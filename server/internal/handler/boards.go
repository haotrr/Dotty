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

type BoardHandler struct{ DB *sql.DB }

func cardToResp(c db.Card) model.CardResp {
	return model.CardResp{
		ID:             c.ID,
		BoardID:        c.BoardID,
		Type:           c.Type,
		X:              c.X,
		Y:              c.Y,
		W:              c.W,
		H:              c.H,
		SortOrder:      c.SortOrder,
		LinkedBoardID:  c.LinkedBoardID,
		ParentCardID:   c.ParentCardID,
		ContainerOrder: c.ContainerOrder,
		Extra:          c.CardData,
	}
}

func connToResp(c db.Connection) model.ConnResp {
	return model.ConnResp{
		ID:        c.ID,
		BoardID:   c.BoardID,
		From:      c.From,
		To:        c.To,
		FromSide:  c.FromSide,
		ToSide:    c.ToSide,
		Label:     c.Label,
		LineStyle: c.LineStyle,
	}
}

func (h *BoardHandler) boardAccess(boardID, userID string) (db.Board, error) {
	board, err := db.GetBoardByID(h.DB, boardID)
	if errors.Is(err, sql.ErrNoRows) {
		return db.Board{}, errors.New("not found")
	}
	if err != nil {
		return db.Board{}, err
	}
	if board.ProjectID != nil {
		proj, err := db.GetProjectByID(h.DB, *board.ProjectID)
		if err != nil {
			return db.Board{}, err
		}
		ok, err := db.IsMember(h.DB, proj.WorkspaceID, userID)
		if err != nil || !ok {
			return db.Board{}, errors.New("forbidden")
		}
	}
	return board, nil
}

func (h *BoardHandler) Get(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)

	board, err := h.boardAccess(boardID, userID)
	if err != nil {
		if err.Error() == "not found" {
			errResp(w, http.StatusNotFound, "not found")
		} else if err.Error() == "forbidden" {
			errResp(w, http.StatusForbidden, "forbidden")
		} else {
			errResp(w, http.StatusInternalServerError, "db error")
		}
		return
	}

	cards, err := db.GetCardsByBoard(h.DB, boardID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	conns, err := db.GetConnectionsByBoard(h.DB, boardID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}

	cardResps := make([]model.CardResp, len(cards))
	for i, c := range cards {
		cardResps[i] = cardToResp(c)
	}
	connResps := make([]model.ConnResp, len(conns))
	for i, c := range conns {
		connResps[i] = connToResp(c)
	}

	ancestors, _ := db.GetBoardAncestors(h.DB, boardID)
	path := make([]model.BoardPathItem, len(ancestors))
	for i, a := range ancestors {
		path[i] = model.BoardPathItem{ID: a.ID, Name: a.Name}
	}

	respond(w, http.StatusOK, model.BoardResp{
		ID:            board.ID,
		ProjectID:     board.ProjectID,
		ParentBoardID: board.ParentBoardID,
		Path:          path,
		Name:          board.Name,
		ViewportTX:    board.ViewportTX,
		ViewportTY:    board.ViewportTY,
		ViewportScale: board.ViewportScale,
		Cards:         cardResps,
		Connections:   connResps,
	})
}

func (h *BoardHandler) ListByProject(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "wsId")
	userID := middleware.UserID(r)
	ok, err := db.IsMember(h.DB, wsID, userID)
	if err != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}
	projectID := r.URL.Query().Get("projectId")
	boards, err := db.GetBoardsByProject(h.DB, projectID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	out := make([]model.BoardResp, len(boards))
	for i, b := range boards {
		out[i] = model.BoardResp{
			ID: b.ID, ProjectID: b.ProjectID, Name: b.Name,
			ViewportTX: b.ViewportTX, ViewportTY: b.ViewportTY, ViewportScale: b.ViewportScale,
			Cards: []model.CardResp{}, Connections: []model.ConnResp{},
		}
	}
	respond(w, http.StatusOK, out)
}

func (h *BoardHandler) Create(w http.ResponseWriter, r *http.Request) {
	wsID := chi.URLParam(r, "wsId")
	userID := middleware.UserID(r)
	ok, err := db.IsMember(h.DB, wsID, userID)
	if err != nil || !ok {
		errResp(w, http.StatusForbidden, "forbidden")
		return
	}

	var req struct {
		Name          string  `json:"name" validate:"required"`
		ProjectID     *string `json:"projectId"`
		ParentBoardID *string `json:"parentBoardId"`
	}
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	board, err := db.CreateBoard(h.DB, req.ProjectID, req.ParentBoardID, req.Name, userID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusCreated, model.BoardResp{
		ID: board.ID, ProjectID: board.ProjectID, ParentBoardID: board.ParentBoardID, Name: board.Name,
		ViewportTX: board.ViewportTX, ViewportTY: board.ViewportTY, ViewportScale: board.ViewportScale,
		Cards: []model.CardResp{}, Connections: []model.ConnResp{},
	})
}

func (h *BoardHandler) Patch(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)
	if _, err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}

	var req model.PatchBoardReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := db.PatchBoard(h.DB, boardID, req.Name, req.ViewportTX, req.ViewportTY, req.ViewportScale); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *BoardHandler) Delete(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)
	if _, err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}
	if err := db.DeleteBoard(h.DB, boardID); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
