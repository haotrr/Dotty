package handler

import (
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"golang.org/x/net/html"
)

type OGHandler struct{}

type ogResult struct {
	Title       string `json:"title"`
	Description string `json:"description"`
	Image       string `json:"image"`
	Favicon     string `json:"favicon"`
	Domain      string `json:"domain"`
}

// GET /api/og?url=https://...
func (h *OGHandler) Fetch(w http.ResponseWriter, r *http.Request) {
	rawURL := r.URL.Query().Get("url")
	if rawURL == "" {
		errResp(w, http.StatusBadRequest, "url required")
		return
	}
	parsed, err := url.Parse(rawURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") {
		errResp(w, http.StatusBadRequest, "invalid url")
		return
	}

	client := &http.Client{Timeout: 8 * time.Second}
	req, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, rawURL, nil)
	req.Header.Set("User-Agent", "Dotty/1.0 (+https://dotty.app; OG fetcher)")
	resp, err := client.Do(req)
	if err != nil {
		errResp(w, http.StatusBadGateway, "fetch failed")
		return
	}
	defer resp.Body.Close()

	// 限制读取 512 KB
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
	if !utf8.Valid(body) {
		body = []byte(strings.ToValidUTF8(string(body), ""))
	}

	res := parseOG(string(body), parsed)
	respond(w, http.StatusOK, res)
}

func parseOG(body string, base *url.URL) ogResult {
	doc, err := html.Parse(strings.NewReader(body))
	if err != nil {
		return ogResult{Domain: base.Host}
	}

	res := ogResult{Domain: base.Host}

	var walk func(*html.Node)
	walk = func(n *html.Node) {
		if n.Type == html.ElementNode {
			switch n.Data {
			case "title":
				if res.Title == "" && n.FirstChild != nil {
					res.Title = strings.TrimSpace(n.FirstChild.Data)
				}
			case "meta":
				prop := attrVal(n, "property")
				name := attrVal(n, "name")
				content := attrVal(n, "content")
				switch {
				case prop == "og:title" && content != "":
					res.Title = content
				case prop == "og:description" && content != "":
					res.Description = content
				case prop == "og:image" && content != "":
					res.Image = resolveURL(base, content)
				case name == "description" && res.Description == "" && content != "":
					res.Description = content
				}
			case "link":
				rel := attrVal(n, "rel")
				href := attrVal(n, "href")
				if (rel == "icon" || rel == "shortcut icon") && href != "" && res.Favicon == "" {
					res.Favicon = resolveURL(base, href)
				}
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(doc)

	// 兜底 favicon
	if res.Favicon == "" {
		res.Favicon = base.Scheme + "://" + base.Host + "/favicon.ico"
	}
	return res
}

func attrVal(n *html.Node, key string) string {
	for _, a := range n.Attr {
		if a.Key == key {
			return a.Val
		}
	}
	return ""
}

func resolveURL(base *url.URL, ref string) string {
	u, err := url.Parse(ref)
	if err != nil {
		return ref
	}
	return base.ResolveReference(u).String()
}
