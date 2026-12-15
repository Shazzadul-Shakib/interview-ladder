// Tests that need Postgres. They run when TEST_DATABASE_URL names a throwaway
// database, and are skipped otherwise. DATABASE_URL is never used.
package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"interview-ladder/internal/db"
)

func TestMain(m *testing.M) {
	url := os.Getenv("TEST_DATABASE_URL")
	os.Setenv("DATABASE_URL", url)
	if url != "" {
		if err := db.Migrate(context.Background(), url); err != nil {
			fmt.Fprintln(os.Stderr, "migrate:", err)
			os.Exit(1)
		}
	}
	os.Exit(m.Run())
}

type client struct {
	t          *testing.T
	id, cookie string
}

// sql runs a statement and returns the first column of its first row, as text.
func sql(t *testing.T, query string, args ...any) string {
	t.Helper()
	pool, err := db.Pool()
	if err != nil {
		t.Fatal(err)
	}
	var out string
	if err := pool.QueryRow(context.Background(), query, args...).Scan(&out); err != nil {
		t.Fatalf("%s: %v", query, err)
	}
	return out
}

func needDB(t *testing.T) {
	t.Helper()
	if os.Getenv("TEST_DATABASE_URL") == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
}

func newUser(t *testing.T, role string) *client {
	t.Helper()
	needDB(t)
	token, name := randomToken(), "u"+strings.ToLower(usernameJunk.ReplaceAllString(strings.ToLower(randomToken()), ""))[:12]
	id := sql(t, `INSERT INTO users (username, display_name, email, role) VALUES ($1,$2,$3,$4) RETURNING id::text`, name, name, name+"@test.invalid", role)
	sql(t, `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1,$2,$3) RETURNING id::text`, id, hashToken(token), time.Now().Add(time.Hour))
	return &client{t, id, token}
}

// call makes a request and returns the status and the decoded body.
func (c *client) call(method, path string, body any) (int, map[string]any) {
	c.t.Helper()
	raw, _ := json.Marshal(body)
	r := httptest.NewRequest(method, path, strings.NewReader(string(raw)))
	r.Header.Set("Sec-Fetch-Site", "same-origin")
	r.AddCookie(&http.Cookie{Name: sessionCookie, Value: c.cookie})
	w := httptest.NewRecorder()
	Handler().ServeHTTP(w, r)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func (c *client) ok(method, path string, body any) map[string]any {
	c.t.Helper()
	status, out := c.call(method, path, body)
	if status != http.StatusOK {
		c.t.Fatalf("%s %s: %d %v", method, path, status, out)
	}
	return out
}

// newQuestion publishes a community question by the author and returns its id and slug.
func newQuestion(t *testing.T, author *client) (id, slug string) {
	t.Helper()
	sql(t, `INSERT INTO tracks (slug, title, summary, sort_order) VALUES ('test','Test','',0)
		ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id::text`)
	sql(t, `INSERT INTO topics (track_id, slug, title, summary_html, why_it_matters_html, level_guide_html, sort_order)
		VALUES ((SELECT id FROM tracks WHERE slug='test'),'test-topic','Test topic','','','',0)
		ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id::text`)
	out := author.ok("POST", "/api/questions", map[string]any{"topic": "test-topic", "level": 2, "title": "What is test number " + randomToken()[:12]})
	slug = out["slug"].(string)
	return sql(t, `SELECT id::text FROM questions WHERE slug=$1`, slug), slug
}

func TestRepeatedReviewsDoNotAdvanceTheSchedule(t *testing.T) {
	u := newUser(t, "user")
	q, _ := newQuestion(t, newUser(t, "user"))
	mark := func(result string) map[string]any {
		return u.ok("POST", "/api/reviews", map[string]any{"questionId": q, "result": result, "mode": "study"})
	}
	for range 5 {
		if got := mark("got"); got["dueInDays"] != float64(1) {
			t.Fatalf("dueInDays = %v", got["dueInDays"])
		}
	}
	if n := sql(t, `SELECT actions::text FROM daily_activity WHERE user_id=$1`, u.id); n != "1" {
		t.Errorf("five clicks counted %s actions", n)
	}
	// A card marked for another look can be learned again straight away.
	mark("again")
	mark("got")
	if s := sql(t, `SELECT state||' '||interval_days FROM progress WHERE user_id=$1`, u.id); s != "known 1" {
		t.Errorf("progress = %s", s)
	}
	// A card that has come due does advance.
	sql(t, `UPDATE progress SET due_at=now() - interval '1 minute' WHERE user_id=$1 RETURNING state`, u.id)
	if got := mark("got"); got["dueInDays"] != float64(3) {
		t.Errorf("a due card gave %v days", got["dueInDays"])
	}
}

func TestAHiddenAnswerStaysHidden(t *testing.T) {
	author, mod, reader := newUser(t, "user"), newUser(t, "moderator"), newUser(t, "user")
	q, slug := newQuestion(t, newUser(t, "user"))
	post := map[string]any{"body": "<p>An answer long enough to publish.</p>"}
	author.ok("PUT", "/api/questions/"+q+"/answer", post)
	a := sql(t, `SELECT id::text FROM answers WHERE question_id=$1`, q)
	for _, c := range []*client{reader, author} {
		c.ok("POST", "/api/reports", map[string]any{"type": "answer", "id": a, "reason": "spam"})
	}
	report := sql(t, `SELECT id::text FROM reports WHERE target_id=$1 LIMIT 1`, a)
	mod.ok("POST", "/api/moderation/"+report, map[string]any{"action": "hide"})

	if n := sql(t, `SELECT answers_count::text FROM questions WHERE id=$1`, q); n != "0" {
		t.Errorf("answers_count = %s", n)
	}
	if n := sql(t, `SELECT count(*)::text FROM reports WHERE target_id=$1 AND status='open'`, a); n != "0" {
		t.Errorf("%s reports still open", n)
	}
	if status, _ := author.call("PUT", "/api/questions/"+q+"/answer", post); status != http.StatusForbidden {
		t.Errorf("editing a hidden answer gave %d", status)
	}
	if status, _ := author.call("DELETE", "/api/answers/"+a, nil); status != http.StatusNotFound {
		t.Errorf("deleting a hidden answer gave %d", status)
	}
	if got := reader.ok("GET", "/api/questions/"+slug, nil); len(got["answers"].([]any)) != 0 {
		t.Errorf("answers = %v", got["answers"])
	}
}

func TestDeletingAnAccountRemovesItsLikesAndReports(t *testing.T) {
	u := newUser(t, "user")
	q, _ := newQuestion(t, newUser(t, "user"))
	u.ok("POST", "/api/likes", map[string]any{"type": "question", "id": q})
	u.ok("POST", "/api/reports", map[string]any{"type": "question", "id": q, "reason": "wrong"})
	u.ok("DELETE", "/api/me", nil)
	left := sql(t, `SELECT (SELECT count(*) FROM likes WHERE user_id=$1) || ' ' || (SELECT count(*) FROM reports WHERE reporter_id=$1)
		|| ' ' || (SELECT likes_count FROM questions WHERE id=$2)`, u.id, q)
	if left != "0 0 0" {
		t.Errorf("likes, reports, likes_count = %s", left)
	}
}

func TestWritesAreRateLimited(t *testing.T) {
	u := newUser(t, "user")
	// Fill this minute's window and the next, so a minute boundary cannot matter.
	sql(t, `INSERT INTO rate_limits (key, minute, count)
		SELECT $1, date_trunc('minute', now()) + n * interval '1 minute', $2::int FROM generate_series(0,1) n RETURNING key`, u.id, writesPerMinute)
	sql(t, `SELECT count(*)::text FROM rate_limits`)
	if status, _ := u.call("POST", "/api/auth/logout", nil); status != http.StatusTooManyRequests {
		t.Errorf("status = %d", status)
	}
}

func TestEveryReadAnswers(t *testing.T) {
	staff, u := newUser(t, "admin"), newUser(t, "user")
	q, slug := newQuestion(t, u)
	name := sql(t, `SELECT username::text FROM users WHERE id=$1`, u.id)
	u.ok("POST", "/api/questions/"+q+"/bookmark", nil)
	u.ok("PUT", "/api/questions/"+q+"/note", map[string]any{"body": "<p>note</p>"})
	u.ok("POST", "/api/reviews", map[string]any{"questionId": q, "result": "got", "mode": "study"})
	u.ok("POST", "/api/reports", map[string]any{"type": "question", "id": q, "reason": "other"})
	staff.ok("POST", "/api/users/"+name+"/follow", nil)
	for _, path := range []string{
		"/api/me", "/api/catalog", "/api/topics/test-topic", "/api/search?q=test%C3%A9" + strings.Repeat("%C3%A9", 300), "/api/search?q=test",
		"/api/questions/" + slug, "/api/sitemap", "/api/practice", "/api/dashboard", "/api/leaderboard", "/api/leaderboard?period=week",
		"/api/leaderboard?period=friends", "/api/users/" + name, "/api/moderation",
	} {
		staff.ok("GET", path, nil)
	}
	u.ok("GET", "/api/dashboard", nil)
}
