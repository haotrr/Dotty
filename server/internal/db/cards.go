package db

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

type Card struct {
	ID             string
	BoardID        string
	Type           string
	X, Y, W, H    float64
	SortOrder      float64
	CardData       map[string]interface{}
	LinkedBoardID  *string
	ParentCardID   *string
	ContainerOrder float64
}

func defaultCardData(cardType string) map[string]interface{} {
	switch cardType {
	case "note":
		return map[string]interface{}{"title": "", "body": "", "color": "paper", "size": "md"}
	case "todo":
		return map[string]interface{}{
			"title": "",
			"items": []interface{}{
				map[string]interface{}{"id": uuid.New().String(), "text": "", "done": false},
			},
		}
	case "image":
		return map[string]interface{}{"tone": "fog", "label": ""}
	case "link":
		return map[string]interface{}{"url": "", "title": "", "domain": "", "favicon": "", "image": ""}
	case "column":
		return map[string]interface{}{"title": "SECTION", "color": "paper"}
	case "board":
		return map[string]interface{}{"name": "", "count": 0, "palette": "a", "color": "paper"}
	default:
		return map[string]interface{}{}
	}
}

func defaultDims(cardType string) (w, h float64) {
	switch cardType {
	case "note":
		return 240, 140
	case "todo":
		return 240, 200
	case "image":
		return 200, 160
	case "link":
		return 220, 200
	case "column":
		return 280, 360
	case "board":
		return 200, 160
	default:
		return 240, 140
	}
}

func CreateCard(db *sql.DB, boardID, cardType, createdBy string, x, y float64) (Card, error) {
	w, h := defaultDims(cardType)
	data := defaultCardData(cardType)
	dataJSON, _ := json.Marshal(data)

	c := Card{
		ID:       uuid.New().String(),
		BoardID:  boardID,
		Type:     cardType,
		X:        x - w/2,
		Y:        y - h/2,
		W:        w,
		H:        h,
		CardData: data,
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO cards (id, board_id, type, x, y, w, h, sort_order, card_data, created_by, created_at, updated_at)
		 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
		c.ID, c.BoardID, c.Type, c.X, c.Y, c.W, c.H, float64(now), string(dataJSON), createdBy, now, now,
	)
	return c, err
}

func GetCardsByBoard(db *sql.DB, boardID string) ([]Card, error) {
	rows, err := db.Query(
		`SELECT id, board_id, type, x, y, w, h, sort_order, card_data, linked_board_id, parent_card_id, container_order
		 FROM cards WHERE board_id = ? ORDER BY sort_order`, boardID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []Card
	for rows.Next() {
		var c Card
		var dataStr string
		var lbid, pcid sql.NullString
		if err := rows.Scan(&c.ID, &c.BoardID, &c.Type, &c.X, &c.Y, &c.W, &c.H, &c.SortOrder, &dataStr, &lbid, &pcid, &c.ContainerOrder); err != nil {
			return nil, err
		}
		if lbid.Valid {
			c.LinkedBoardID = &lbid.String
		}
		if pcid.Valid {
			c.ParentCardID = &pcid.String
		}
		c.CardData = make(map[string]interface{})
		_ = json.Unmarshal([]byte(dataStr), &c.CardData)
		out = append(out, c)
	}
	return out, rows.Err()
}

type PatchCardParams struct {
	X              *float64
	Y              *float64
	W              *float64
	H              *float64
	SortOrder      *float64
	LinkedBoardID  *string
	ParentCardID   *string // use empty-string sentinel to clear (set to NULL)
	ContainerOrder *float64
	Extra          map[string]interface{}
	ClearParent    bool // when true, set parent_card_id = NULL
}

func PatchCard(db *sql.DB, id, boardID string, x, y, w, h, sortOrder *float64, linkedBoardID *string, extra map[string]interface{}) error {
	return PatchCardFull(db, id, boardID, PatchCardParams{
		X: x, Y: y, W: w, H: h, SortOrder: sortOrder, LinkedBoardID: linkedBoardID, Extra: extra,
	})
}

func PatchCardFull(db *sql.DB, id, boardID string, p PatchCardParams) error {
	now := time.Now().UnixMilli()

	if len(p.Extra) > 0 {
		var dataStr string
		err := db.QueryRow(`SELECT card_data FROM cards WHERE id = ? AND board_id = ?`, id, boardID).Scan(&dataStr)
		if err != nil {
			return err
		}
		existing := make(map[string]interface{})
		_ = json.Unmarshal([]byte(dataStr), &existing)
		for k, v := range p.Extra {
			existing[k] = v
		}
		merged, _ := json.Marshal(existing)
		_, err = db.Exec(
			`UPDATE cards SET card_data = ?, updated_at = ? WHERE id = ? AND board_id = ?`,
			string(merged), now, id, boardID,
		)
		if err != nil {
			return err
		}
	}

	if p.ClearParent {
		_, err := db.Exec(
			`UPDATE cards SET
			   x               = COALESCE(?, x),
			   y               = COALESCE(?, y),
			   w               = COALESCE(?, w),
			   h               = COALESCE(?, h),
			   sort_order      = COALESCE(?, sort_order),
			   linked_board_id = COALESCE(?, linked_board_id),
			   parent_card_id  = NULL,
			   container_order = COALESCE(?, container_order),
			   updated_at      = ?
			 WHERE id = ? AND board_id = ?`,
			p.X, p.Y, p.W, p.H, p.SortOrder, p.LinkedBoardID, p.ContainerOrder, now, id, boardID,
		)
		return err
	}

	_, err := db.Exec(
		`UPDATE cards SET
		   x               = COALESCE(?, x),
		   y               = COALESCE(?, y),
		   w               = COALESCE(?, w),
		   h               = COALESCE(?, h),
		   sort_order      = COALESCE(?, sort_order),
		   linked_board_id = COALESCE(?, linked_board_id),
		   parent_card_id  = COALESCE(?, parent_card_id),
		   container_order = COALESCE(?, container_order),
		   updated_at      = ?
		 WHERE id = ? AND board_id = ?`,
		p.X, p.Y, p.W, p.H, p.SortOrder, p.LinkedBoardID, p.ParentCardID, p.ContainerOrder, now, id, boardID,
	)
	return err
}

func BatchPatchPositions(db *sql.DB, boardID string, items []struct{ ID string; X, Y float64 }) error {
	now := time.Now().UnixMilli()
	for _, it := range items {
		_, err := db.Exec(
			`UPDATE cards SET x = ?, y = ?, updated_at = ? WHERE id = ? AND board_id = ?`,
			it.X, it.Y, now, it.ID, boardID,
		)
		if err != nil {
			return err
		}
	}
	return nil
}

func DeleteCard(db *sql.DB, id, boardID string) error {
	_, err := db.Exec(`DELETE FROM cards WHERE id = ? AND board_id = ?`, id, boardID)
	return err
}

func DuplicateCard(db *sql.DB, id, boardID, createdBy string) (Card, error) {
	var src Card
	var dataStr string
	var lbid, pcid sql.NullString
	err := db.QueryRow(
		`SELECT id, board_id, type, x, y, w, h, sort_order, card_data, linked_board_id, parent_card_id, container_order
		 FROM cards WHERE id = ? AND board_id = ?`, id, boardID,
	).Scan(&src.ID, &src.BoardID, &src.Type, &src.X, &src.Y, &src.W, &src.H, &src.SortOrder, &dataStr, &lbid, &pcid, &src.ContainerOrder)
	if err != nil {
		return Card{}, err
	}
	if lbid.Valid {
		src.LinkedBoardID = &lbid.String
	}
	if pcid.Valid {
		src.ParentCardID = &pcid.String
	}

	newCard := Card{
		ID:            uuid.New().String(),
		BoardID:       boardID,
		Type:          src.Type,
		X:             src.X + 24,
		Y:             src.Y + 24,
		W:             src.W,
		H:             src.H,
		SortOrder:     src.SortOrder + 0.001,
		LinkedBoardID: src.LinkedBoardID,
	}
	_ = json.Unmarshal([]byte(dataStr), &newCard.CardData)

	now := time.Now().UnixMilli()
	_, err = db.Exec(
		`INSERT INTO cards (id, board_id, type, x, y, w, h, sort_order, card_data, linked_board_id, created_by, created_at, updated_at)
		 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
		newCard.ID, newCard.BoardID, newCard.Type, newCard.X, newCard.Y, newCard.W, newCard.H, newCard.SortOrder,
		dataStr, src.LinkedBoardID, createdBy, now, now,
	)
	return newCard, err
}
