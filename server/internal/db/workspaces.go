package db

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Workspace struct {
	ID      string
	Name    string
	OwnerID string
	Plan    string
}

func CreateWorkspace(db *sql.DB, name, ownerID string) (Workspace, error) {
	ws := Workspace{
		ID:      uuid.New().String(),
		Name:    name,
		OwnerID: ownerID,
		Plan:    "free",
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO workspaces (id, name, owner_id, plan, created_at, updated_at)
		 VALUES (?,?,?,?,?,?)`,
		ws.ID, ws.Name, ws.OwnerID, ws.Plan, now, now,
	)
	if err != nil {
		return ws, err
	}
	_, err = db.Exec(
		`INSERT INTO workspace_members (workspace_id, user_id, role, joined_at)
		 VALUES (?,?,?,?)`,
		ws.ID, ownerID, "owner", now,
	)
	return ws, err
}

func GetWorkspacesForUser(db *sql.DB, userID string) ([]Workspace, error) {
	rows, err := db.Query(
		`SELECT w.id, w.name, w.owner_id, w.plan
		 FROM workspaces w
		 JOIN workspace_members m ON m.workspace_id = w.id
		 WHERE m.user_id = ?`, userID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Workspace
	for rows.Next() {
		var ws Workspace
		if err := rows.Scan(&ws.ID, &ws.Name, &ws.OwnerID, &ws.Plan); err != nil {
			return nil, err
		}
		out = append(out, ws)
	}
	return out, rows.Err()
}

func GetWorkspaceByID(db *sql.DB, id string) (Workspace, error) {
	var ws Workspace
	err := db.QueryRow(
		`SELECT id, name, owner_id, plan FROM workspaces WHERE id = ?`, id,
	).Scan(&ws.ID, &ws.Name, &ws.OwnerID, &ws.Plan)
	return ws, err
}

func PatchWorkspace(db *sql.DB, id, name string) error {
	now := time.Now().UnixMilli()
	_, err := db.Exec(`UPDATE workspaces SET name = ?, updated_at = ? WHERE id = ?`, name, now, id)
	return err
}

func IsMember(db *sql.DB, workspaceID, userID string) (bool, error) {
	var count int
	err := db.QueryRow(
		`SELECT COUNT(*) FROM workspace_members WHERE workspace_id = ? AND user_id = ?`,
		workspaceID, userID,
	).Scan(&count)
	return count > 0, err
}
