package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

func PUT(w http.ResponseWriter, r *http.Request) { api.SaveAnswer(w, r) }
