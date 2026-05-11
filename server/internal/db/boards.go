package db

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Board struct {
	ID            string
	ProjectID     *string
	Name          string
	ViewportTX    float64
	ViewportTY    float64
	ViewportScale float64
	ShareToken    *string
}

func CreateBoard(db *sql.DB, projectID *string, name, createdBy string) (Board, error) {
	b := Board{
		ID:            uuid.New().String(),
		ProjectID:     projectID,
		Name:          name,
		ViewportScale: 1.0,
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO boards (id, project_id, name, viewport_tx, viewport_ty, viewport_scale, created_by, created_at, updated_at)
		 VALUES (?,?,?,?,?,?,?,?,?)`,
		b.ID, projectID, b.Name, b.ViewportTX, b.ViewportTY, b.ViewportScale, createdBy, now, now,
	)
	return b, err
}

func GetBoardByID(db *sql.DB, id string) (Board, error) {
	var b Board
	var pid, tok sql.NullString
	err := db.QueryRow(
		`SELECT id, project_id, name, viewport_tx, viewport_ty, viewport_scale, share_token
		 FROM boards WHERE id = ?`, id,
	).Scan(&b.ID, &pid, &b.Name, &b.ViewportTX, &b.ViewportTY, &b.ViewportScale, &tok)
	if pid.Valid {
		b.ProjectID = &pid.String
	}
	if tok.Valid {
		b.ShareToken = &tok.String
	}
	return b, err
}

func GetBoardByShareToken(db *sql.DB, token string) (Board, error) {
	var b Board
	var pid, tok sql.NullString
	err := db.QueryRow(
		`SELECT id, project_id, name, viewport_tx, viewport_ty, viewport_scale, share_token
		 FROM boards WHERE share_token = ?`, token,
	).Scan(&b.ID, &pid, &b.Name, &b.ViewportTX, &b.ViewportTY, &b.ViewportScale, &tok)
	if pid.Valid {
		b.ProjectID = &pid.String
	}
	if tok.Valid {
		b.ShareToken = &tok.String
	}
	return b, err
}

func SetShareToken(db *sql.DB, boardID string, token *string) error {
	now := time.Now().UnixMilli()
	_, err := db.Exec(`UPDATE boards SET share_token = ?, updated_at = ? WHERE id = ?`, token, now, boardID)
	return err
}

func GetBoardsByProject(db *sql.DB, projectID string) ([]Board, error) {
	rows, err := db.Query(
		`SELECT id, project_id, name, viewport_tx, viewport_ty, viewport_scale
		 FROM boards WHERE project_id = ? ORDER BY created_at ASC`, projectID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Board
	for rows.Next() {
		var b Board
		var pid sql.NullString
		if err := rows.Scan(&b.ID, &pid, &b.Name, &b.ViewportTX, &b.ViewportTY, &b.ViewportScale); err != nil {
			return nil, err
		}
		if pid.Valid {
			b.ProjectID = &pid.String
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

func PatchBoard(db *sql.DB, id string, name *string, tx, ty, scale *float64) error {
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`UPDATE boards SET
		   name           = COALESCE(?, name),
		   viewport_tx    = COALESCE(?, viewport_tx),
		   viewport_ty    = COALESCE(?, viewport_ty),
		   viewport_scale = COALESCE(?, viewport_scale),
		   updated_at     = ?
		 WHERE id = ?`,
		name, tx, ty, scale, now, id,
	)
	return err
}

func DeleteBoard(db *sql.DB, id string) error {
	_, err := db.Exec(`DELETE FROM boards WHERE id = ?`, id)
	return err
}
