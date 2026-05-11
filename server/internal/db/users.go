package db

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID           string
	Email        string
	Name         string
	PasswordHash string
	Theme        string
}

func CreateUser(db *sql.DB, name, email, hash string) (User, error) {
	u := User{
		ID:           uuid.New().String(),
		Email:        email,
		Name:         name,
		PasswordHash: hash,
		Theme:        "cream",
	}
	now := time.Now().UnixMilli()
	_, err := db.Exec(
		`INSERT INTO users (id, email, name, password_hash, theme, created_at, updated_at)
		 VALUES (?,?,?,?,?,?,?)`,
		u.ID, u.Email, u.Name, u.PasswordHash, u.Theme, now, now,
	)
	return u, err
}

func GetUserByEmail(db *sql.DB, email string) (User, error) {
	var u User
	err := db.QueryRow(
		`SELECT id, email, name, password_hash, theme FROM users WHERE email = ?`, email,
	).Scan(&u.ID, &u.Email, &u.Name, &u.PasswordHash, &u.Theme)
	return u, err
}

func GetUserByID(db *sql.DB, id string) (User, error) {
	var u User
	err := db.QueryRow(
		`SELECT id, email, name, theme FROM users WHERE id = ?`, id,
	).Scan(&u.ID, &u.Email, &u.Name, &u.Theme)
	return u, err
}
