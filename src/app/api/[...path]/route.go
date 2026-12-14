// Every /api request is served by one Go route, so a host counts one function
// (Vercel's Hobby plan allows 12). The endpoints are listed in internal/api/router.go.
package route

import (
	"net/http"

	"interview-ladder/internal/api"
)

var handler = api.Handler()

func GET(w http.ResponseWriter, r *http.Request) { handler.ServeHTTP(w, r) }

func POST(w http.ResponseWriter, r *http.Request) { handler.ServeHTTP(w, r) }

func PUT(w http.ResponseWriter, r *http.Request) { handler.ServeHTTP(w, r) }

func PATCH(w http.ResponseWriter, r *http.Request) { handler.ServeHTTP(w, r) }

func DELETE(w http.ResponseWriter, r *http.Request) { handler.ServeHTTP(w, r) }
