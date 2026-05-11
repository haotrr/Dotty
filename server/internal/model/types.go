package model

// ---- Request / Response types ----

type RegisterReq struct {
	Name     string `json:"name" validate:"required,min=1,max=100"`
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required,min=8"`
}

type LoginReq struct {
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required"`
}

type AuthResp struct {
	Token string   `json:"token"`
	User  UserResp `json:"user"`
}

type UserResp struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Theme string `json:"theme"`
}

type WorkspaceResp struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Plan string `json:"plan"`
}

type ProjectResp struct {
	ID          string        `json:"id"`
	WorkspaceID string        `json:"workspaceId"`
	ParentID    *string       `json:"parentId"`
	Name        string        `json:"name"`
	Emoji       string        `json:"emoji"`
	SortOrder   float64       `json:"sortOrder"`
	Children    []ProjectResp `json:"children"`
}

type BoardPathItem struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type BoardResp struct {
	ID            string          `json:"id"`
	ProjectID     *string         `json:"projectId"`
	ParentBoardID *string         `json:"parentBoardId,omitempty"`
	Path          []BoardPathItem `json:"path,omitempty"`
	Name          string          `json:"name"`
	ViewportTX    float64         `json:"viewportTx"`
	ViewportTY    float64         `json:"viewportTy"`
	ViewportScale float64         `json:"viewportScale"`
	Cards         []CardResp      `json:"cards"`
	Connections   []ConnResp      `json:"connections"`
}

// CardResp is a flat representation — card_data fields are merged in at the top level
// so the frontend can access card.title, card.color, etc. directly.
type CardResp struct {
	ID             string                 `json:"id"`
	BoardID        string                 `json:"boardId"`
	Type           string                 `json:"type"`
	X              float64                `json:"x"`
	Y              float64                `json:"y"`
	W              float64                `json:"w"`
	H              float64                `json:"h"`
	SortOrder      float64                `json:"sortOrder"`
	LinkedBoardID  *string                `json:"linkedBoardId,omitempty"`
	ParentCardID   *string                `json:"parentCardId,omitempty"`
	ContainerOrder float64                `json:"containerOrder"`
	Extra          map[string]interface{} `json:"-"` // merged into JSON via MarshalJSON
}

type ConnResp struct {
	ID        string  `json:"id"`
	BoardID   string  `json:"boardId"`
	From      string  `json:"from"`
	To        string  `json:"to"`
	FromSide  string  `json:"fromSide"`
	ToSide    string  `json:"toSide"`
	Label     *string `json:"label,omitempty"`
	LineStyle string  `json:"lineStyle"`
}

type CreateCardReq struct {
	Type string  `json:"type" validate:"required"`
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
	W    float64 `json:"w"`
	H    float64 `json:"h"`
}

type PatchCardReq struct {
	X              *float64               `json:"x"`
	Y              *float64               `json:"y"`
	W              *float64               `json:"w"`
	H              *float64               `json:"h"`
	SortOrder      *float64               `json:"sortOrder"`
	ContainerOrder *float64               `json:"containerOrder"`
	ClearParent    bool                   `json:"clearParent"`
	LinkedBoardID  *string                `json:"-"`
	ParentCardID   *string                `json:"-"`
	Extra          map[string]interface{} `json:"-"`
}

type BatchPatchItem struct {
	ID string  `json:"id"`
	X  float64 `json:"x"`
	Y  float64 `json:"y"`
}

type CreateConnReq struct {
	From      string  `json:"from" validate:"required"`
	To        string  `json:"to" validate:"required"`
	FromSide  string  `json:"fromSide" validate:"required"`
	ToSide    string  `json:"toSide" validate:"required"`
	LineStyle string  `json:"lineStyle"`
}

type PatchBoardReq struct {
	Name          *string  `json:"name"`
	ViewportTX    *float64 `json:"viewportTx"`
	ViewportTY    *float64 `json:"viewportTy"`
	ViewportScale *float64 `json:"viewportScale"`
}

type CreateProjectReq struct {
	Name      string  `json:"name" validate:"required"`
	Emoji     string  `json:"emoji"`
	ParentID  *string `json:"parentId"`
	SortOrder float64 `json:"sortOrder"`
}

type PatchProjectReq struct {
	Name      *string  `json:"name"`
	Emoji     *string  `json:"emoji"`
	ParentID  *string  `json:"parentId"`
	SortOrder *float64 `json:"sortOrder"`
}

type ErrResp struct {
	Error string `json:"error"`
}
