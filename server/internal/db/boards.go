package db

import (
	"database/sql"
	"errors"
	"time"

	"github.com/google/uuid"
)

type Board struct {
	ID            string
	ProjectID     *string
	ParentBoardID *string
	Name          string
	ViewportTX    float64
	ViewportTY    float64
	ViewportScale float64
	ShareToken    *string
}

// BoardCrumb is a single step in the ancestor chain (id + name).
type BoardCrumb struct {
	ID   string
	Name string
}

func CreateBoard(db *sql.DB, projectID *string, parentBoardID *string, name, createdBy string) (Board, error) {
	b := Board{
		ID:            uuid.New().String(),
		ProjectID:     projectID,
		ParentBoardID: parentBoardID,
		Name:          name,
		ViewportScale: 1.0,
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO boards (id, project_id, parent_board_id, name, viewport_tx, viewport_ty, viewport_scale, created_by, created_at, updated_at)
		 VALUES (?,?,?,?,?,?,?,?,?,?)`,
		b.ID, projectID, parentBoardID, b.Name, b.ViewportTX, b.ViewportTY, b.ViewportScale, createdBy, now, now,
	)
	return b, err
}

func scanBoard(row *sql.Row) (Board, error) {
	var b Board
	var pid, pbid, tok sql.NullString
	err := row.Scan(&b.ID, &pid, &pbid, &b.Name, &b.ViewportTX, &b.ViewportTY, &b.ViewportScale, &tok)
	if pid.Valid {
		b.ProjectID = &pid.String
	}
	if pbid.Valid {
		b.ParentBoardID = &pbid.String
	}
	if tok.Valid {
		b.ShareToken = &tok.String
	}
	return b, err
}

func GetBoardByID(db *sql.DB, id string) (Board, error) {
	row := db.QueryRow(
		`SELECT id, project_id, parent_board_id, name, viewport_tx, viewport_ty, viewport_scale, share_token
		 FROM boards WHERE id = ?`, id,
	)
	return scanBoard(row)
}

func GetBoardByShareToken(db *sql.DB, token string) (Board, error) {
	row := db.QueryRow(
		`SELECT id, project_id, parent_board_id, name, viewport_tx, viewport_ty, viewport_scale, share_token
		 FROM boards WHERE share_token = ?`, token,
	)
	return scanBoard(row)
}

// GetBoardAncestors returns the chain from root to the direct parent of boardID (exclusive of boardID itself).
func GetBoardAncestors(db *sql.DB, boardID string) ([]BoardCrumb, error) {
	var chain []BoardCrumb
	current := boardID
	seen := map[string]bool{current: true}
	for {
		var parentID sql.NullString
		var parentName string
		err := db.QueryRow(
			`SELECT parent_board_id, name FROM boards WHERE id = ?`, current,
		).Scan(&parentID, &parentName)
		if err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				break
			}
			return nil, err
		}
		if !parentID.Valid {
			break
		}
		pid := parentID.String
		if seen[pid] {
			break // guard against cycles
		}
		seen[pid] = true
		var name string
		err = db.QueryRow(`SELECT name FROM boards WHERE id = ?`, pid).Scan(&name)
		if err != nil {
			break
		}
		chain = append([]BoardCrumb{{ID: pid, Name: name}}, chain...)
		current = pid
	}
	return chain, nil
}

func SetShareToken(db *sql.DB, boardID string, token *string) error {
	now := time.Now().UnixMilli()
	_, err := db.Exec(`UPDATE boards SET share_token = ?, updated_at = ? WHERE id = ?`, token, now, boardID)
	return err
}

func GetBoardsByProject(db *sql.DB, projectID string) ([]Board, error) {
	rows, err := db.Query(
		`SELECT id, project_id, parent_board_id, name, viewport_tx, viewport_ty, viewport_scale
		 FROM boards WHERE project_id = ? ORDER BY created_at ASC`, projectID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Board
	for rows.Next() {
		var b Board
		var pid, pbid sql.NullString
		if err := rows.Scan(&b.ID, &pid, &pbid, &b.Name, &b.ViewportTX, &b.ViewportTY, &b.ViewportScale); err != nil {
			return nil, err
		}
		if pid.Valid {
			b.ProjectID = &pid.String
		}
		if pbid.Valid {
			b.ParentBoardID = &pbid.String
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
