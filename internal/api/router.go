package api

import (
	"net/http"

	"interview-ladder/internal/httpx"
)

// Handler returns the router for every endpoint under /api.
func Handler() http.Handler {
	mux := http.NewServeMux()
	mux.Handle("GET /api/healthz", public(health))
	mux.Handle("GET /api/readyz", public(ready))
	mux.Handle("GET /api/auth/providers", public(providers))
	mux.Handle("GET /api/auth/{provider}/start", public(oauthStart))
	mux.Handle("GET /api/auth/{provider}/callback", public(oauthCallback))
	mux.Handle("POST /api/auth/dev", public(devLogin))
	mux.Handle("POST /api/auth/logout", public(logout))
	mux.Handle("GET /api/me", public(getMe))
	mux.Handle("PATCH /api/me", signedIn(updateMe))
	mux.Handle("DELETE /api/me", signedIn(deleteMe))
	mux.Handle("GET /api/catalog", public(catalog))
	mux.Handle("GET /api/topics/{slug}", public(topic))
	mux.Handle("GET /api/search", public(search))
	mux.Handle("GET /api/sitemap", public(sitemap))
	mux.Handle("POST /api/questions", signedIn(createQuestion))
	mux.Handle("GET /api/questions/{key}", public(question))
	mux.Handle("DELETE /api/questions/{key}", signedIn(deleteQuestion))
	mux.Handle("PUT /api/questions/{key}/answer", signedIn(saveAnswer))
	mux.Handle("POST /api/questions/{key}/bookmark", signedIn(toggleBookmark))
	mux.Handle("PUT /api/questions/{key}/note", signedIn(saveNote))
	mux.Handle("DELETE /api/answers/{id}", signedIn(deleteAnswer))
	mux.Handle("POST /api/likes", signedIn(toggleLike))
	mux.Handle("POST /api/reports", signedIn(createReport))
	mux.Handle("GET /api/moderation", signedIn(listReports))
	mux.Handle("POST /api/moderation/{id}", signedIn(resolveReport))
	mux.Handle("GET /api/practice", signedIn(practice))
	mux.Handle("GET /api/exams/options", signedIn(examOptions))
	mux.Handle("GET /api/exams", signedIn(listExams))
	mux.Handle("POST /api/exams", signedIn(createExam))
	mux.Handle("GET /api/exams/{id}", signedIn(getExam))
	mux.Handle("POST /api/exams/{id}/answer", signedIn(answerExam))
	mux.Handle("POST /api/exams/{id}/finish", signedIn(finishExam))
	mux.Handle("POST /api/reviews", signedIn(review))
	mux.Handle("DELETE /api/progress/{id}", signedIn(clearProgress))
	mux.Handle("GET /api/dashboard", signedIn(dashboard))
	mux.Handle("GET /api/leaderboard", signedIn(leaderboard))
	mux.Handle("GET /api/users/{username}", public(profile))
	mux.Handle("POST /api/users/{username}/follow", signedIn(toggleFollow))
	mux.HandleFunc("/api/", func(w http.ResponseWriter, _ *http.Request) {
		httpx.Error(w, errNotFound.status, errNotFound.code, errNotFound.message)
	})
	return mux
}
