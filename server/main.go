package main

import (
	"log"
	"net/http"
	"os"

	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"

	"github.com/haotrr/dotty/server/internal/db"
	"github.com/haotrr/dotty/server/internal/handler"
	"github.com/haotrr/dotty/server/internal/middleware"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = "./dotty.db"
	}

	database, err := db.Open(dbPath)
	if err != nil {
		log.Fatalf("db open: %v", err)
	}
	defer database.Close()

	uploadDir := "./uploads"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		log.Fatalf("uploads dir: %v", err)
	}

	auth := &handler.AuthHandler{DB: database}
	ws := &handler.WorkspaceHandler{DB: database}
	proj := &handler.ProjectHandler{DB: database}
	board := &handler.BoardHandler{DB: database}
	card := &handler.CardHandler{DB: database}
	conn := &handler.ConnHandler{DB: database}
	upload := &handler.UploadHandler{UploadDir: uploadDir}
	share := &handler.ShareHandler{DB: database}
	og := &handler.OGHandler{}

	r := chi.NewRouter()
	r.Use(chiMiddleware.Logger)
	r.Use(chiMiddleware.Recoverer)
	r.Use(middleware.CORS)

	// Public auth routes
	r.Post("/api/auth/register", auth.Register)
	r.Post("/api/auth/login", auth.Login)

	// Protected routes
	r.Group(func(r chi.Router) {
		r.Use(middleware.Auth)

		r.Get("/api/auth/me", auth.Me)

		// Workspaces
		r.Get("/api/workspaces", ws.List)
		r.Post("/api/workspaces", ws.Create)
		r.Get("/api/workspaces/{wsId}", ws.Get)
		r.Patch("/api/workspaces/{wsId}", ws.Patch)

		// Projects
		r.Get("/api/workspaces/{wsId}/projects", proj.List)
		r.Post("/api/workspaces/{wsId}/projects", proj.Create)
		r.Patch("/api/projects/{projectId}", proj.Patch)
		r.Delete("/api/projects/{projectId}", proj.Delete)

		// Boards
		r.Get("/api/workspaces/{wsId}/boards", board.ListByProject)
		r.Post("/api/workspaces/{wsId}/boards", board.Create)
		r.Get("/api/boards/{boardId}", board.Get)
		r.Patch("/api/boards/{boardId}", board.Patch)
		r.Delete("/api/boards/{boardId}", board.Delete)

		// Cards
		r.Post("/api/boards/{boardId}/cards", card.Create)
		r.Patch("/api/boards/{boardId}/cards/{cardId}", card.Patch)
		r.Post("/api/boards/{boardId}/cards/{cardId}/duplicate", card.Duplicate)
		r.Delete("/api/boards/{boardId}/cards/{cardId}", card.Delete)
		r.Patch("/api/boards/{boardId}/cards", card.BatchPatch)

		// Connections
		r.Post("/api/boards/{boardId}/connections", conn.Create)
		r.Patch("/api/boards/{boardId}/connections/{connId}", conn.Patch)
		r.Delete("/api/boards/{boardId}/connections/{connId}", conn.Delete)

		// Uploads
		r.Post("/api/uploads", upload.Upload)

		// Share (enable/disable)
		r.Post("/api/boards/{boardId}/share", share.Enable)
		r.Delete("/api/boards/{boardId}/share", share.Disable)

		// OG metadata
		r.Get("/api/og", og.Fetch)
	})

	// Public share route (no auth)
	r.Get("/api/share/{token}", share.PublicGet)

	// Serve uploaded files
	r.Handle("/uploads/*", http.StripPrefix("/uploads/", http.FileServer(http.Dir(uploadDir))))

	log.Printf("Dotty server listening on :%s", port)
	if err := http.ListenAndServe(":"+port, r); err != nil {
		log.Fatalf("server: %v", err)
	}
}
