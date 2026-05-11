package db

import (
	"database/sql"
	"strings"

	_ "modernc.org/sqlite"
)

func Open(path string) (*sql.DB, error) {
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1) // SQLite: single writer
	if _, err = db.Exec(`PRAGMA journal_mode=WAL`); err != nil {
		return nil, err
	}
	if _, err = db.Exec(`PRAGMA foreign_keys=ON`); err != nil {
		return nil, err
	}
	if err = migrate(db); err != nil {
		return nil, err
	}
	return db, nil
}

func migrate(db *sql.DB) error {
	if _, err := db.Exec(schema); err != nil {
		return err
	}
	return migrateV2(db)
}

// migrateV2 adds columns introduced after the initial schema.
// Each ALTER TABLE is attempted and the error is ignored if the column already exists.
func migrateV2(db *sql.DB) error {
	alterStmts := []string{
		`ALTER TABLE cards ADD COLUMN parent_card_id TEXT REFERENCES cards(id) ON DELETE SET NULL`,
		`ALTER TABLE cards ADD COLUMN container_order REAL NOT NULL DEFAULT 0.0`,
	}
	for _, stmt := range alterStmts {
		if _, err := db.Exec(stmt); err != nil {
			// SQLite returns "duplicate column name" when the column already exists; skip.
			if !isDuplicateColumn(err) {
				return err
			}
		}
	}
	_, err := db.Exec(`CREATE INDEX IF NOT EXISTS idx_cards_parent ON cards(parent_card_id)`)
	return err
}

func isDuplicateColumn(err error) bool {
	return err != nil && (strings.Contains(err.Error(), "duplicate column name") || strings.Contains(err.Error(), "already exists"))
}

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url    TEXT,
  theme         TEXT NOT NULL DEFAULT 'cream',
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  owner_id   TEXT NOT NULL REFERENCES users(id),
  plan       TEXT NOT NULL DEFAULT 'free',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL DEFAULT 'editor',
  joined_at    INTEGER NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS projects (
  id           TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  parent_id    TEXT REFERENCES projects(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  emoji        TEXT NOT NULL DEFAULT '📄',
  sort_order   REAL NOT NULL DEFAULT 0.0,
  is_deleted   INTEGER NOT NULL DEFAULT 0,
  created_by   TEXT NOT NULL REFERENCES users(id),
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS boards (
  id               TEXT PRIMARY KEY,
  project_id       TEXT REFERENCES projects(id) ON DELETE SET NULL,
  parent_board_id  TEXT REFERENCES boards(id),
  name             TEXT NOT NULL,
  viewport_tx      REAL NOT NULL DEFAULT 0.0,
  viewport_ty      REAL NOT NULL DEFAULT 0.0,
  viewport_scale   REAL NOT NULL DEFAULT 1.0,
  share_token      TEXT UNIQUE,
  share_permission TEXT NOT NULL DEFAULT 'view',
  created_by       TEXT NOT NULL REFERENCES users(id),
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id              TEXT PRIMARY KEY,
  board_id        TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  type            TEXT NOT NULL,
  x               REAL NOT NULL,
  y               REAL NOT NULL,
  w               REAL NOT NULL,
  h               REAL NOT NULL,
  sort_order      REAL NOT NULL DEFAULT 0.0,
  card_data       TEXT NOT NULL DEFAULT '{}',
  linked_board_id TEXT REFERENCES boards(id),
  created_by      TEXT NOT NULL REFERENCES users(id),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS connections (
  id           TEXT PRIMARY KEY,
  board_id     TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  from_card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  to_card_id   TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  from_side    TEXT NOT NULL,
  to_side      TEXT NOT NULL,
  label        TEXT,
  line_style   TEXT NOT NULL DEFAULT 'hand',
  created_by   TEXT NOT NULL REFERENCES users(id),
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_workspace  ON projects(workspace_id);
CREATE INDEX IF NOT EXISTS idx_projects_parent     ON projects(parent_id);
CREATE INDEX IF NOT EXISTS idx_boards_project      ON boards(project_id);
CREATE INDEX IF NOT EXISTS idx_cards_board         ON cards(board_id);
CREATE INDEX IF NOT EXISTS idx_connections_board   ON connections(board_id);
CREATE INDEX IF NOT EXISTS idx_members_user        ON workspace_members(user_id);
`
