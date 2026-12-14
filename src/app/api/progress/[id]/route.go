package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

func DELETE(w http.ResponseWriter, r *http.Request) { api.ClearProgress(w, r) }
