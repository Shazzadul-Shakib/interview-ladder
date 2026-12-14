package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

func GET(w http.ResponseWriter, r *http.Request) { api.Me(w, r) }

func PATCH(w http.ResponseWriter, r *http.Request) { api.UpdateMe(w, r) }

func DELETE(w http.ResponseWriter, r *http.Request) { api.DeleteMe(w, r) }
