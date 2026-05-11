package handler

import (
	"database/sql"
	"errors"
	"net/http"

	"github.com/haotrr/dotty/server/internal/db"
	"github.com/haotrr/dotty/server/internal/middleware"
	"github.com/haotrr/dotty/server/internal/model"
	"github.com/haotrr/dotty/server/internal/service"
)

type AuthHandler struct{ DB *sql.DB }

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req model.RegisterReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	hash, err := service.HashPassword(req.Password)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "hash error")
		return
	}
	user, err := db.CreateUser(h.DB, req.Name, req.Email, hash)
	if err != nil {
		errResp(w, http.StatusConflict, "email already registered")
		return
	}
	// Auto-create personal workspace
	_, _ = db.CreateWorkspace(h.DB, req.Name+"'s Workspace", user.ID)

	token, err := service.SignJWT(user.ID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "token error")
		return
	}
	respond(w, http.StatusCreated, model.AuthResp{
		Token: token,
		User:  model.UserResp{ID: user.ID, Name: user.Name, Email: user.Email, Theme: user.Theme},
	})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req model.LoginReq
	if err := decode(r, &req); err != nil {
		errResp(w, http.StatusBadRequest, err.Error())
		return
	}
	user, err := db.GetUserByEmail(h.DB, req.Email)
	if errors.Is(err, sql.ErrNoRows) {
		errResp(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	if err := service.VerifyPassword(user.PasswordHash, req.Password); err != nil {
		errResp(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	token, err := service.SignJWT(user.ID)
	if err != nil {
		errResp(w, http.StatusInternalServerError, "token error")
		return
	}
	respond(w, http.StatusOK, model.AuthResp{
		Token: token,
		User:  model.UserResp{ID: user.ID, Name: user.Name, Email: user.Email, Theme: user.Theme},
	})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	userID := middleware.UserID(r)
	user, err := db.GetUserByID(h.DB, userID)
	if errors.Is(err, sql.ErrNoRows) {
		errResp(w, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		errResp(w, http.StatusInternalServerError, "db error")
		return
	}
	respond(w, http.StatusOK, model.UserResp{ID: user.ID, Name: user.Name, Email: user.Email, Theme: user.Theme})
}
