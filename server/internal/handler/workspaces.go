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

type WorkspaceHandler struct{ DB *sql.DB }

func (h *WorkspaceHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserID(r)
	wss, err := db.GetWorkspacesForUser(h.DB, userID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	out := make([]model.WorkspaceResp, len(wss))
	for i, ws := range wss {
		out[i] = model.WorkspaceResp{ID: ws.ID, Name: ws.Name, Plan: ws.Plan}
	}
	respond(w, http.StatusOK, out)
}

func (h *WorkspaceHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserID(r)
	var req struct {
		Name string `json:"name"`
	}
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	if req.Name == "" {
		req.Name = "My Workspace"
	}
	ws, err := db.CreateWorkspace(h.DB, req.Name, userID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusCreated, model.WorkspaceResp{ID: ws.ID, Name: ws.Name, Plan: ws.Plan})
}

func (h *WorkspaceHandler) Patch(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "wsId")
	userID := middleware.UserID(r)
	ok, err := db.IsMember(h.DB, wsID, userID)
	if err != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}
	var req struct {
		Name string `json:"name"`
	}
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	if req.Name == "" {
		errResp(w, http.StatusBadRequest, "name required")
		return
	}
	if err := db.PatchWorkspace(h.DB, wsID, req.Name); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusOK, model.WorkspaceResp{ID: wsID, Name: req.Name})
}

func (h *WorkspaceHandler) Get(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "wsId")
	userID := middleware.UserID(r)
	ok, err := db.IsMember(h.DB, wsID, userID)
	if err != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}
	ws, err := db.GetWorkspaceByID(h.DB, wsID)
	if errors.Is(err, sql.ErrNoRows) {
		errResp(w, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusOK, model.WorkspaceResp{ID: ws.ID, Name: ws.Name, Plan: ws.Plan})
}
