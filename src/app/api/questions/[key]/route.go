package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

func GET(w http.ResponseWriter, r *http.Request) { api.Question(w, r) }

func DELETE(w http.ResponseWriter, r *http.Request) { api.DeleteQuestion(w, r) }
