package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

func POST(w http.ResponseWriter, r *http.Request) { api.ToggleBookmark(w, r) }
