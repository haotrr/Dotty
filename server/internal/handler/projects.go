package handler

import (
	"database/sql"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/haotrr/dotty/server/internal/db"
	"github.com/haotrr/dotty/server/internal/middleware"
	"github.com/haotrr/dotty/server/internal/model"
)

type ProjectHandler struct{ DB *sql.DB }

func buildProjectTree(projects []db.Project) []model.ProjectResp {
	byID := make(map[string]*model.ProjectResp)
	for i := range projects {
		p := &projects[i]
		byID[p.ID] = &model.ProjectResp{
			ID:          p.ID,
			WorkspaceID: p.WorkspaceID,
			ParentID:    p.ParentID,
			Name:        p.Name,
			Emoji:       p.Emoji,
			SortOrder:   p.SortOrder,
			Children:    []model.ProjectResp{},
		}
	}
	roots := make([]model.ProjectResp, 0)
	for _, p := range projects {
		node := byID[p.ID]
		if p.ParentID == nil {
			roots = append(roots, *node)
		} else if parent, ok := byID[*p.ParentID]; ok {
			parent.Children = append(parent.Children, *node)
		}
	}
	return roots
}

func (h *ProjectHandler) List(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "wsId")
	userID := middleware.UserID(r)
	ok, err := db.IsMember(h.DB, wsID, userID)
	if err != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}
	projects, err := db.GetProjectsByWorkspace(h.DB, wsID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusOK, buildProjectTree(projects))
}

func (h *ProjectHandler) Create(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "wsId")
	userID := middleware.UserID(r)
	ok, err := db.IsMember(h.DB, wsID, userID)
	if err != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}
	var req model.CreateProjectReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	emoji := req.Emoji
	if emoji == "" {
		emoji = "📄"
	}
	p, err := db.CreateProject(h.DB, wsID, req.Name, emoji, req.ParentID, req.SortOrder, userID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusCreated, model.ProjectResp{
		ID: p.ID, WorkspaceID: p.WorkspaceID, ParentID: p.ParentID,
		Name: p.Name, Emoji: p.Emoji, SortOrder: p.SortOrder, Children: []model.ProjectResp{},
	})
}

func (h *ProjectHandler) Patch(w http.ResponseWriter, r *http.Request) {
	pID := chi.URLParam(r, "projectId")
	userID := middleware.UserID(r)

	proj, err := db.GetProjectByID(h.DB, pID)
	if errors.Is(err, sql.ErrNoRows) {
		errResp(w, http.StatusNotFound, "not found")
		return
	}
	ok, err2 := db.IsMember(h.DB, proj.WorkspaceID, userID)
	if err2 != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}

	var req model.PatchProjectReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	var parentPtr **string
	if req.ParentID != nil {
		parentPtr = &req.ParentID
	}
	if err := db.PatchProject(h.DB, pID, req.Name, req.Emoji, parentPtr, req.SortOrder); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	updated, _ := db.GetProjectByID(h.DB, pID)
	respond(w, http.StatusOK, model.ProjectResp{
		ID: updated.ID, WorkspaceID: updated.WorkspaceID, ParentID: updated.ParentID,
		Name: updated.Name, Emoji: updated.Emoji, SortOrder: updated.SortOrder, Children: []model.ProjectResp{},
	})
}

func (h *ProjectHandler) Delete(w http.ResponseWriter, r *http.Request) {
	pID := chi.URLParam(r, "projectId")
	userID := middleware.UserID(r)

	proj, err := db.GetProjectByID(h.DB, pID)
	if errors.Is(err, sql.ErrNoRows) {
		errResp(w, http.StatusNotFound, "not found")
		return
	}
	ok, err2 := db.IsMember(h.DB, proj.WorkspaceID, userID)
	if err2 != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}
	if err := db.DeleteProject(h.DB, pID); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
