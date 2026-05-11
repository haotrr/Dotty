package handler

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/haotrr/dotty/server/internal/db"
	"github.com/haotrr/dotty/server/internal/middleware"
	"github.com/haotrr/dotty/server/internal/model"
)

type ShareHandler struct{ DB *sql.DB }

func randToken() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// POST /api/boards/:boardId/share — 开启分享，返回 token
func (h *ShareHandler) Enable(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)

	bh := &BoardHandler{DB: h.DB}
	board, err := bh.boardAccess(boardID, userID)
	if err != nil {
		if err.Error() == "not found" {
			errResp(w, http.StatusNotFound, "not found")
		} else {
			errResp(w, http.StatusForbidden, err.Error())
		}
		return
	}

	// 已有 token 直接返回
	if board.ShareToken != nil {
		respond(w, http.StatusOK, map[string]string{"token": *board.ShareToken})
		return
	}

	tok, err := randToken()
	if err != nil {
		errResp(w, http.StatusInternalServerError, "token error")
		return
	}
	if err := db.SetShareToken(h.DB, boardID, &tok); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusOK, map[string]string{"token": tok})
}

// DELETE /api/boards/:boardId/share — 撤销分享
func (h *ShareHandler) Disable(w http.ResponseWriter, r *http.Request) {
	boardID := chi.URLParam(r, "boardId")
	userID := middleware.UserID(r)

	bh := &BoardHandler{DB: h.DB}
	if _, err := bh.boardAccess(boardID, userID); err != nil {
		errResp(w, http.StatusForbidden, err.Error())
		return
	}
	if err := db.SetShareToken(h.DB, boardID, nil); err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// GET /api/share/:token — 无需认证，返回只读 board 数据
func (h *ShareHandler) PublicGet(w http.ResponseWriter, r *http.Request) {
	token := chi.URLParam(r, "token")

	board, err := db.GetBoardByShareToken(h.DB, token)
	if errors.Is(err, sql.ErrNoRows) {
		errResp(w, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}

	cards, err := db.GetCardsByBoard(h.DB, board.ID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	conns, err := db.GetConnectionsByBoard(h.DB, board.ID)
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

	respond(w, http.StatusOK, model.BoardResp{
		ID:            board.ID,
		ProjectID:     board.ProjectID,
		Name:          board.Name,
		ViewportTX:    board.ViewportTX,
		ViewportTY:    board.ViewportTY,
		ViewportScale: board.ViewportScale,
		Cards:         cardResps,
		Connections:   connResps,
	})
}
