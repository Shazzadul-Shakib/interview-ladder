// Package api is the HTTP API. Every response is JSON.
package api

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"interview-ladder/internal/db"
	"interview-ladder/internal/httpx"
)

// apiError is an error that is safe to show to the caller.
type apiError struct {
	status        int
	code, message string
}

func (e *apiError) Error() string { return e.message }

func bad(msg string) error { return &apiError{http.StatusBadRequest, "invalid", msg} }

var (
	errUnauthorized = &apiError{http.StatusUnauthorized, "unauthenticated", "Sign in to continue."}
	errForbidden    = &apiError{http.StatusForbidden, "forbidden", "You cannot do that."}
	errNotFound     = &apiError{http.StatusNotFound, "not_found", "Not found."}
	errTooMany      = &apiError{http.StatusTooManyRequests, "rate_limited", "Too many requests. Try again shortly."}
)

type req struct {
	*http.Request
	w    http.ResponseWriter
	db   *pgxpool.Pool
	user *User // nil when signed out
}

func (r *req) ctx() context.Context { return r.Context() }

// decode reads a JSON body of at most 256 KiB.
func (r *req) decode(v any) error {
	r.Body = http.MaxBytesReader(r.w, r.Body, 256<<10)
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		return bad("The request body is not valid JSON.")
	}
	return nil
}

type handlerFunc func(r *req) (any, error)

func public(h handlerFunc) http.HandlerFunc   { return wrap(h, false) }
func signedIn(h handlerFunc) http.HandlerFunc { return wrap(h, true) }

func health(*req) (any, error) { return map[string]string{"status": "ok"}, nil }

func wrap(h handlerFunc, needUser bool) http.HandlerFunc {
	return func(w http.ResponseWriter, hr *http.Request) {
		ctx, cancel := context.WithTimeout(hr.Context(), 20*time.Second)
		defer cancel()
		r := &req{Request: hr.WithContext(ctx), w: w}

		err := func() error {
			if hr.Method != http.MethodGet && hr.Method != http.MethodHead {
				if !sameOrigin(hr) {
					return errForbidden
				}
			}
			if hr.URL.Path != "/api/healthz" {
				pool, err := db.Pool()
				if err != nil {
					return err
				}
				r.db = pool
				if r.user, err = currentUser(r); err != nil {
					return err
				}
			}
			write := hr.Method != http.MethodGet && hr.Method != http.MethodHead
			if write && !limiter.allow(r.clientKey(), time.Now()) {
				return errTooMany
			}
			if needUser && r.user == nil {
				return errUnauthorized
			}
			body, err := h(r)
			if err != nil {
				return err
			}
			if body != nil { // nil means the handler wrote the response itself
				httpx.JSON(w, http.StatusOK, body)
			}
			return nil
		}()
		if err == nil {
			return
		}
		var known *apiError
		var pg *pgconn.PgError
		switch {
		case errors.As(err, &known):
		case errors.Is(err, pgx.ErrNoRows):
			known = errNotFound
		case errors.As(err, &pg) && pg.Code == "22P02": // malformed uuid
			known = errNotFound
		default:
			slog.ErrorContext(ctx, "request failed", "method", hr.Method, "path", hr.URL.Path, "error", err)
			known = &apiError{http.StatusInternalServerError, "internal", "Something went wrong."}
		}
		httpx.Error(w, known.status, known.code, known.message)
	}
}

// sameOrigin blocks cross-site form posts and fetches (CSRF).
func sameOrigin(r *http.Request) bool {
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" {
		return site == "same-origin" || site == "none"
	}
	origin := r.Header.Get("Origin")
	if origin == "" {
		return false
	}
	u, err := url.Parse(origin)
	if err != nil {
		return false
	}
	if app, err := url.Parse(os.Getenv("APP_ORIGIN")); err == nil && app.Host != "" {
		return u.Host == app.Host
	}
	return u.Host == r.Host
}

// clientKey identifies who to rate limit: the account, or else the address.
func (r *req) clientKey() string {
	if r.user != nil {
		return r.user.ID
	}
	ip, _, _ := strings.Cut(r.Header.Get("X-Forwarded-For"), ",")
	return ip
}

// rateLimiter caps writes per caller in a fixed window. It is per process, which
// is enough to stop a runaway script on a single instance.
type rateLimiter struct {
	mu    sync.Mutex
	since time.Time
	count map[string]int
}

const writesPerMinute = 90

var limiter = &rateLimiter{}

func (l *rateLimiter) allow(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now.Sub(l.since) >= time.Minute {
		l.since, l.count = now, map[string]int{}
	}
	l.count[key]++
	return l.count[key] <= writesPerMinute
}

func ready(r *req) (any, error) {
	err := r.db.Ping(r.ctx())
	if err != nil { // a scaled-to-zero database can fail the first attempt
		err = r.db.Ping(r.ctx())
	}
	if err != nil {
		slog.ErrorContext(r.ctx(), "database not ready", "error", err)
		return nil, &apiError{http.StatusServiceUnavailable, "not_ready", "The database is unreachable."}
	}
	return map[string]string{"status": "ready"}, nil
}

// rows runs a query and maps each row to a map keyed by column name.
func rows(r *req, sql string, args ...any) ([]map[string]any, error) {
	res, err := r.db.Query(r.ctx(), sql, args...)
	if err != nil {
		return nil, err
	}
	out, err := pgx.CollectRows(res, pgx.RowToMap)
	if out == nil {
		out = []map[string]any{}
	}
	return out, err
}

func one(r *req, sql string, args ...any) (map[string]any, error) {
	res, err := r.db.Query(r.ctx(), sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectExactlyOneRow(res, pgx.RowToMap)
}

type query struct {
	sql  string
	args []any
}

// batch runs several queries in one round trip and returns their rows in order.
func batch(r *req, queries ...query) ([][]map[string]any, error) {
	b := &pgx.Batch{}
	out := make([][]map[string]any, len(queries))
	for i, q := range queries {
		b.Queue(q.sql, q.args...).Query(func(res pgx.Rows) error {
			found, err := pgx.CollectRows(res, pgx.RowToMap)
			if found == nil {
				found = []map[string]any{}
			}
			out[i] = found
			return err
		})
	}
	return out, r.db.SendBatch(r.ctx(), b).Close()
}

// uid is the signed-in user's id, or nil, for use as a query argument.
func (r *req) uid() any {
	if r.user == nil {
		return nil
	}
	return r.user.ID
}
