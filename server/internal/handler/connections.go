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

type ConnHandler struct{ DB *sql.DB }

func (h *ConnHandler) boardAccess(boardID, userID string) error {
	board, err := db.GetBoardByID(h.DB, boardID)
	if errors.Is(err, sql.ErrNoRows) {
		return errors.New("not found")
	}
	if err != nil {
		return err
	}
	if board.ProjectID != nil {
		proj, err := db.GetProjectByID(h.DB, *board.ProjectID)
		if err != nil {
			return err
		}
		ok, err := db.IsMember(h.DB, proj.WorkspaceID, userID)
		if err != nil || !ok {
			return errors.New("forbidden")
		}
	}
	return nil
}

func (h *ConnHandler) Create(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}

	var req model.CreateConnReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	conn, err := db.CreateConnection(h.DB, boardID, req.From, req.To, req.FromSide, req.ToSide, req.LineStyle, userID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusCreated, connToResp(conn))
}

func (h *ConnHandler) Patch(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	connID := chi.URLParam(r, "connId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}

	var req struct {
		Label     *string `json:"label"`
		LineStyle *string `json:"lineStyle"`
	}
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := db.PatchConnection(h.DB, connID, boardID, req.Label, req.LineStyle); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *ConnHandler) Delete(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	connID := chi.URLParam(r, "connId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}
	if err := db.DeleteConnection(h.DB, connID, boardID); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
