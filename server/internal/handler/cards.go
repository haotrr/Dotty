package handler

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/haotrr/dotty/server/internal/db"
	"github.com/haotrr/dotty/server/internal/middleware"
	"github.com/haotrr/dotty/server/internal/model"
)

type CardHandler struct{ DB *sql.DB }

func (h *CardHandler) boardAccess(boardID, userID string) error {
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

func (h *CardHandler) Create(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}

	var req model.CreateCardReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	card, err := db.CreateCard(h.DB, boardID, req.Type, userID, req.X, req.Y)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusCreated, cardToResp(card))
}

func (h *CardHandler) Patch(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	cardID := chi.URLParam(r, "cardId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}

	var req model.PatchCardReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	if err := db.PatchCardFull(h.DB, cardID, boardID, db.PatchCardParams{
		X: req.X, Y: req.Y, W: req.W, H: req.H,
		SortOrder: req.SortOrder, ContainerOrder: req.ContainerOrder,
		LinkedBoardID: req.LinkedBoardID, ParentCardID: req.ParentCardID,
		ClearParent: req.ClearParent,
		Extra: req.Extra,
	}); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *CardHandler) BatchPatch(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}

	var items []model.BatchPatchItem
	if err := json.NewDecoder(r.Body).Decode(&items); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	dbItems := make([]struct {
		ID   string
		X, Y float64
	}, len(items))
	for i, it := range items {
		dbItems[i] = struct {
			ID   string
			X, Y float64
		}{it.ID, it.X, it.Y}
	}
	if err := db.BatchPatchPositions(h.DB, boardID, dbItems); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *CardHandler) Delete(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	cardID := chi.URLParam(r, "cardId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}
	if err := db.DeleteCard(h.DB, cardID, boardID); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *CardHandler) Duplicate(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	cardID := chi.URLParam(r, "cardId")
	userID := middleware.UserID(r)
	if err := h.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}
	card, err := db.DuplicateCard(h.DB, cardID, boardID, userID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusCreated, cardToResp(card))
}
