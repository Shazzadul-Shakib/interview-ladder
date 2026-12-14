// Package route reports whether the database is reachable.
package route

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"interview-ladder/internal/db"
	"interview-ladder/internal/httpx"
)

func GET(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Second)
	defer cancel()

	pool, err := db.Pool()
	if err == nil {
		// A scaled-to-zero database can fail the first attempt.
		if err = pool.Ping(ctx); err != nil {
			err = pool.Ping(ctx)
		}
	}
	if err != nil {
		slog.ErrorContext(ctx, "database not ready", "error", err)
		httpx.Error(w, http.StatusServiceUnavailable, "not_ready", "The database is unreachable.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "ready"})
}
