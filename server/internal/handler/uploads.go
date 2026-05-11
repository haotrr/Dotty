package handler

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/haotrr/dotty/server/internal/middleware"
)

const maxUploadSize = 10 << 20 // 10 MB

type UploadHandler struct {
	UploadDir string
}

func (h *UploadHandler) Upload(w http.ResponseWriter, r *http.Request) {
	_ = middleware.UserID(r) // auth required

	if err := r.ParseMultipartForm(maxUploadSize); err != nil {
		errResp(w, http.StatusBadRequest, "file too large")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		errResp(w, http.StatusBadRequest, "no file")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowed := map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".gif": true, ".webp": true, ".svg": true}
	if !allowed[ext] {
		errResp(w, http.StatusBadRequest, "file type not allowed")
		return
	}

	name := fmt.Sprintf("%d%s", time.Now().UnixNano(), ext)
	dst, err := os.Create(filepath.Join(h.UploadDir, name))
	if err != nil {
		errResp(w, http.StatusInternalServerError, "storage error")
		return
	}
	defer dst.Close()
	if _, err := io.Copy(dst, file); err != nil {
		errResp(w, http.StatusInternalServerError, "write error")
		return
	}

	respond(w, http.StatusCreated, map[string]string{"url": "/uploads/" + name})
}
