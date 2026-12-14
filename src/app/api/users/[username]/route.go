package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

func GET(w http.ResponseWriter, r *http.Request) { api.Profile(w, r) }
