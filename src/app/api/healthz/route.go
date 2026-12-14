// Package route reports that the process is up.
package route

import (
	"net/http"

	"interview-ladder/internal/httpx"
)

func GET(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
