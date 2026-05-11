package db

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Project struct {
	ID          string
	WorkspaceID string
	ParentID    *string
	Name        string
	Emoji       string
	SortOrder   float64
}

func CreateProject(db *sql.DB, wsID, name, emoji string, parentID *string, sortOrder float64, createdBy string) (Project, error) {
	p := Project{
		ID:          uuid.New().String(),
		WorkspaceID: wsID,
		ParentID:    parentID,
		Name:        name,
		Emoji:       emoji,
		SortOrder:   sortOrder,
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO projects (id, workspace_id, parent_id, name, emoji, sort_order, created_by, created_at, updated_at)
		 VALUES (?,?,?,?,?,?,?,?,?)`,
		p.ID, p.WorkspaceID, parentID, p.Name, p.Emoji, p.SortOrder, createdBy, now, now,
	)
	return p, err
}

func GetProjectsByWorkspace(db *sql.DB, wsID string) ([]Project, error) {
	rows, err := db.Query(
		`SELECT id, workspace_id, parent_id, name, emoji, sort_order
		 FROM projects WHERE workspace_id = ? AND is_deleted = 0
		 ORDER BY sort_order`, wsID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Project
	for rows.Next() {
		var p Project
		var pid sql.NullString
		if err := rows.Scan(&p.ID, &p.WorkspaceID, &pid, &p.Name, &p.Emoji, &p.SortOrder); err != nil {
			return nil, err
		}
		if pid.Valid {
			p.ParentID = &pid.String
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func GetProjectByID(db *sql.DB, id string) (Project, error) {
	var p Project
	var pid sql.NullString
	err := db.QueryRow(
		`SELECT id, workspace_id, parent_id, name, emoji, sort_order
		 FROM projects WHERE id = ? AND is_deleted = 0`, id,
	).Scan(&p.ID, &p.WorkspaceID, &pid, &p.Name, &p.Emoji, &p.SortOrder)
	if pid.Valid {
		p.ParentID = &pid.String
	}
	return p, err
}

func PatchProject(db *sql.DB, id string, name, emoji *string, parentID **string, sortOrder *float64) error {
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`UPDATE projects SET
		   name       = COALESCE(?, name),
		   emoji      = COALESCE(?, emoji),
		   sort_order = COALESCE(?, sort_order),
		   updated_at = ?
		 WHERE id = ?`,
		name, emoji, sortOrder, now, id,
	)
	if err != nil {
		return err
	}
	if parentID != nil {
		_, err = db.Exec(`UPDATE projects SET parent_id = ? WHERE id = ?`, *parentID, id)
	}
	return err
}

func DeleteProject(db *sql.DB, id string) error {
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`UPDATE projects SET is_deleted = 1, updated_at = ? WHERE id = ?`, now, id,
	)
	return err
}
