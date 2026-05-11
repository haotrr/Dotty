package db

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type Connection struct {
	ID        string
	BoardID   string
	From      string
	To        string
	FromSide  string
	ToSide    string
	Label     *string
	LineStyle string
}

func CreateConnection(db *sql.DB, boardID, from, to, fromSide, toSide, lineStyle, createdBy string) (Connection, error) {
	if lineStyle == "" {
		lineStyle = "hand"
	}
	c := Connection{
		ID:        uuid.New().String(),
		BoardID:   boardID,
		From:      from,
		To:        to,
		FromSide:  fromSide,
		ToSide:    toSide,
		LineStyle: lineStyle,
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO connections (id, board_id, from_card_id, to_card_id, from_side, to_side, line_style, created_by, created_at)
		 VALUES (?,?,?,?,?,?,?,?,?)`,
		c.ID, c.BoardID, c.From, c.To, c.FromSide, c.ToSide, c.LineStyle, createdBy, now,
	)
	return c, err
}

func GetConnectionsByBoard(db *sql.DB, boardID string) ([]Connection, error) {
	rows, err := db.Query(
		`SELECT id, board_id, from_card_id, to_card_id, from_side, to_side, label, line_style
		 FROM connections WHERE board_id = ?`, boardID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Connection
	for rows.Next() {
		var c Connection
		var label sql.NullString
		if err := rows.Scan(&c.ID, &c.BoardID, &c.From, &c.To, &c.FromSide, &c.ToSide, &label, &c.LineStyle); err != nil {
			return nil, err
		}
		if label.Valid {
			c.Label = &label.String
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func PatchConnection(db *sql.DB, id, boardID string, label *string, lineStyle *string) error {
	_, err := db.Exec(
		`UPDATE connections SET
		   label      = COALESCE(?, label),
		   line_style = COALESCE(?, line_style)
		 WHERE id = ? AND board_id = ?`,
		label, lineStyle, id, boardID,
	)
	return err
}

func DeleteConnection(db *sql.DB, id, boardID string) error {
	_, err := db.Exec(`DELETE FROM connections WHERE id = ? AND board_id = ?`, id, boardID)
	return err
}
