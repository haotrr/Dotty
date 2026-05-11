package model

import "encoding/json"

func (c CardResp) MarshalJSON() ([]byte, error) {
	m := map[string]interface{}{
		"id":             c.ID,
		"boardId":        c.BoardID,
		"type":           c.Type,
		"x":              c.X,
		"y":              c.Y,
		"w":              c.W,
		"h":              c.H,
		"sortOrder":      c.SortOrder,
		"containerOrder": c.ContainerOrder,
	}
	if c.LinkedBoardID != nil {
		m["linkedBoardId"] = *c.LinkedBoardID
	}
	if c.ParentCardID != nil {
		m["parentCardId"] = *c.ParentCardID
	}
	for k, v := range c.Extra {
		m[k] = v
	}
	return json.Marshal(m)
}

func (p *PatchCardReq) UnmarshalJSON(data []byte) error {
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	p.Extra = make(map[string]interface{})
	for k, v := range raw {
		switch k {
		case "x":
			var f float64
			if json.Unmarshal(v, &f) == nil {
				p.X = &f
			}
		case "y":
			var f float64
			if json.Unmarshal(v, &f) == nil {
				p.Y = &f
			}
		case "w":
			var f float64
			if json.Unmarshal(v, &f) == nil {
				p.W = &f
			}
		case "h":
			var f float64
			if json.Unmarshal(v, &f) == nil {
				p.H = &f
			}
		case "sortOrder":
			var f float64
			if json.Unmarshal(v, &f) == nil {
				p.SortOrder = &f
			}
		case "containerOrder":
			var f float64
			if json.Unmarshal(v, &f) == nil {
				p.ContainerOrder = &f
			}
		case "clearParent":
			var b bool
			if json.Unmarshal(v, &b) == nil {
				p.ClearParent = b
			}
		case "linkedBoardId":
			var s string
			if json.Unmarshal(v, &s) == nil {
				p.LinkedBoardID = &s
			}
		case "parentCardId":
			var s string
			if json.Unmarshal(v, &s) == nil {
				p.ParentCardID = &s
			}
		default:
			var val interface{}
			if json.Unmarshal(v, &val) == nil {
				p.Extra[k] = val
			}
		}
	}
	return nil
}
