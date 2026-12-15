package api

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	sessionCookie = "session"
	oauthCookie   = "oauth"
	sessionTTL    = 30 * 24 * time.Hour
)

type User struct {
	ID            string  `json:"id"`
	Username      string  `json:"username"`
	DisplayName   string  `json:"displayName"`
	Email         string  `json:"email"`
	AvatarURL     *string `json:"avatarUrl"`
	Bio           string  `json:"bio"`
	Timezone      string  `json:"timezone"`
	Role          string  `json:"role"`
	DailyGoal     int     `json:"dailyGoal"`
	ProfilePublic bool    `json:"profilePublic"`
	OnLeaderboard bool    `json:"onLeaderboard"`

	stats userStats // loaded with the session, so no request pays a second round trip
}

type userStats struct {
	Points  int `json:"points"`
	Streak  int `json:"streak"`
	Longest int `json:"longest"`
	Known   int `json:"known"`
	Due     int `json:"due"`
	Today   int `json:"today"`
}

func (u *User) staff() bool { return u.Role == "moderator" || u.Role == "admin" }

func currentUser(r *req) (*User, error) {
	c, err := r.Cookie(sessionCookie)
	if err != nil {
		return nil, nil
	}
	var u User
	var lastActive *time.Time
	err = r.db.QueryRow(r.ctx(), `SELECT u.id, u.username::text, u.display_name, u.email::text, u.avatar_url, u.bio, u.timezone,
			u.role, u.daily_goal, u.profile_public, u.show_on_leaderboard,
			COALESCE(st.points_total,0), COALESCE(st.streak_current,0), COALESCE(st.streak_longest,0), st.last_active_day,
			(SELECT count(*) FROM progress p WHERE p.user_id=u.id AND p.state='known'),
			(SELECT count(*) FROM progress p WHERE p.user_id=u.id AND p.due_at<=now()),
			COALESCE((SELECT actions FROM daily_activity d WHERE d.user_id=u.id AND d.day=(now() AT TIME ZONE u.timezone)::date),0)
		FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN user_stats st ON st.user_id=u.id
		WHERE s.token_hash = $1 AND s.expires_at > now() AND u.banned_at IS NULL AND u.deleted_at IS NULL`, hashToken(c.Value)).
		Scan(&u.ID, &u.Username, &u.DisplayName, &u.Email, &u.AvatarURL, &u.Bio, &u.Timezone, &u.Role, &u.DailyGoal, &u.ProfilePublic, &u.OnLeaderboard,
			&u.stats.Points, &u.stats.Streak, &u.stats.Longest, &lastActive, &u.stats.Known, &u.stats.Due, &u.stats.Today)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	// A streak that missed yesterday is over, even though the row still holds it.
	if lastActive == nil || lastActive.Before(dayIn(time.Now(), u.Timezone).AddDate(0, 0, -1)) {
		u.stats.Streak = 0
	}
	return &u, nil
}

func hashToken(t string) []byte {
	sum := sha256.Sum256([]byte(t))
	return sum[:]
}

func randomToken() string {
	b := make([]byte, 32)
	rand.Read(b) // never fails since Go 1.24
	return base64.RawURLEncoding.EncodeToString(b)
}

func origin(r *http.Request) string {
	if o := strings.TrimRight(os.Getenv("APP_ORIGIN"), "/"); o != "" {
		return o
	}
	scheme := "http"
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	return scheme + "://" + r.Host
}

func setCookie(r *req, name, value string, maxAge int) {
	http.SetCookie(r.w, &http.Cookie{
		Name: name, Value: value, Path: "/", MaxAge: maxAge, HttpOnly: true,
		SameSite: http.SameSiteLaxMode, Secure: strings.HasPrefix(origin(r.Request), "https://"),
	})
}

type provider struct {
	authURL, tokenURL, scope string
}

var oauthProviders = map[string]provider{
	"google": {"https://accounts.google.com/o/oauth2/v2/auth", "https://oauth2.googleapis.com/token", "openid email profile"},
	"github": {"https://github.com/login/oauth/authorize", "https://github.com/login/oauth/access_token", "read:user user:email"},
}

func credentials(name string) (id, secret string, ok bool) {
	p := strings.ToUpper(name)
	id, secret = os.Getenv(p+"_CLIENT_ID"), os.Getenv(p+"_CLIENT_SECRET")
	return id, secret, id != "" && secret != ""
}

// devLoginAllowed is true only when switched on and APP_ORIGIN names this machine.
// The request's Host header is not trusted, because a caller chooses it.
func devLoginAllowed() bool {
	o, err := url.Parse(os.Getenv("APP_ORIGIN"))
	return os.Getenv("DEV_LOGIN") == "true" && err == nil && (o.Hostname() == "localhost" || o.Hostname() == "127.0.0.1")
}

func providers(r *req) (any, error) {
	_, _, google := credentials("google")
	_, _, github := credentials("github")
	return map[string]bool{"google": google, "github": github, "dev": devLoginAllowed()}, nil
}

// safeNext keeps post-login redirects on this site.
func safeNext(s string) string {
	if !strings.HasPrefix(s, "/") || strings.HasPrefix(s, "//") || strings.ContainsAny(s, "\\\r\n\t") {
		return "/me"
	}
	return s
}

func oauthStart(r *req) (any, error) {
	name := r.PathValue("provider")
	p, known := oauthProviders[name]
	id, _, configured := credentials(name)
	if !known || !configured {
		return nil, errNotFound
	}
	state, verifier := randomToken(), randomToken()
	flow := url.Values{"state": {state}, "verifier": {verifier}, "next": {safeNext(r.URL.Query().Get("next"))}}
	setCookie(r, oauthCookie, base64.RawURLEncoding.EncodeToString([]byte(flow.Encode())), 600)
	challenge := sha256.Sum256([]byte(verifier))
	q := url.Values{
		"client_id": {id}, "response_type": {"code"}, "scope": {p.scope}, "state": {state},
		"redirect_uri":          {origin(r.Request) + "/api/auth/" + name + "/callback"},
		"code_challenge":        {base64.RawURLEncoding.EncodeToString(challenge[:])},
		"code_challenge_method": {"S256"},
	}
	http.Redirect(r.w, r.Request, p.authURL+"?"+q.Encode(), http.StatusFound)
	return nil, nil
}

func oauthCallback(r *req) (any, error) {
	name := r.PathValue("provider")
	p, known := oauthProviders[name]
	id, secret, configured := credentials(name)
	if !known || !configured {
		return nil, errNotFound
	}
	fail := func() (any, error) {
		http.Redirect(r.w, r.Request, "/signin?error=failed", http.StatusFound)
		return nil, nil
	}
	c, err := r.Cookie(oauthCookie)
	if err != nil {
		return fail()
	}
	setCookie(r, oauthCookie, "", -1)
	raw, err := base64.RawURLEncoding.DecodeString(c.Value)
	if err != nil {
		return fail()
	}
	flow, err := url.ParseQuery(string(raw))
	code := r.URL.Query().Get("code")
	if err != nil || code == "" || flow.Get("state") == "" || r.URL.Query().Get("state") != flow.Get("state") {
		return fail()
	}
	var token struct {
		AccessToken string `json:"access_token"`
	}
	form := url.Values{
		"client_id": {id}, "client_secret": {secret}, "code": {code}, "grant_type": {"authorization_code"},
		"redirect_uri": {origin(r.Request) + "/api/auth/" + name + "/callback"}, "code_verifier": {flow.Get("verifier")},
	}
	if err := fetchJSON(r.ctx(), "POST", p.tokenURL, "", strings.NewReader(form.Encode()), &token); err != nil || token.AccessToken == "" {
		return fail()
	}
	who, err := identify(r.ctx(), name, token.AccessToken)
	if err != nil {
		return fail()
	}
	created, err := signIn(r, name, who)
	if err != nil {
		return nil, err
	}
	next := safeNext(flow.Get("next"))
	if created {
		next = "/settings?" + url.Values{"welcome": {"1"}, "next": {next}}.Encode()
	}
	http.Redirect(r.w, r.Request, next, http.StatusFound)
	return nil, nil
}

func fetchJSON(ctx context.Context, method, target, bearer string, body io.Reader, out any) error {
	hr, err := http.NewRequestWithContext(ctx, method, target, body)
	if err != nil {
		return err
	}
	hr.Header.Set("Accept", "application/json")
	hr.Header.Set("User-Agent", "interview-practice")
	if body != nil {
		hr.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	if bearer != "" {
		hr.Header.Set("Authorization", "Bearer "+bearer)
	}
	res, err := http.DefaultClient.Do(hr)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%s returned %d", target, res.StatusCode)
	}
	return json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(out)
}

type identity struct {
	ID, Email, Name, Avatar string
}

// identify returns the account behind a token. Only verified emails are accepted,
// because accounts are linked by email.
func identify(ctx context.Context, name, token string) (identity, error) {
	if name == "google" {
		var g struct {
			Sub      string `json:"sub"`
			Email    string `json:"email"`
			Verified bool   `json:"email_verified"`
			Name     string `json:"name"`
			Picture  string `json:"picture"`
		}
		err := fetchJSON(ctx, "GET", "https://openidconnect.googleapis.com/v1/userinfo", token, nil, &g)
		if err != nil || g.Sub == "" || !g.Verified {
			return identity{}, errors.New("google: no verified identity")
		}
		return identity{g.Sub, g.Email, g.Name, g.Picture}, nil
	}
	var gh struct {
		ID     int64  `json:"id"`
		Login  string `json:"login"`
		Name   string `json:"name"`
		Avatar string `json:"avatar_url"`
	}
	if err := fetchJSON(ctx, "GET", "https://api.github.com/user", token, nil, &gh); err != nil || gh.ID == 0 {
		return identity{}, errors.New("github: no identity")
	}
	var emails []struct {
		Email             string `json:"email"`
		Primary, Verified bool
	}
	if err := fetchJSON(ctx, "GET", "https://api.github.com/user/emails", token, nil, &emails); err != nil {
		return identity{}, err
	}
	for _, e := range emails {
		if e.Primary && e.Verified {
			if gh.Name == "" {
				gh.Name = gh.Login
			}
			return identity{strconv.FormatInt(gh.ID, 10), e.Email, gh.Name, gh.Avatar}, nil
		}
	}
	return identity{}, errors.New("github: no verified email")
}

var usernameJunk = regexp.MustCompile(`[^a-z0-9]+`)

func newUsername(name string) string {
	base := strings.Trim(usernameJunk.ReplaceAllString(strings.ToLower(name), "-"), "-")
	if len(base) > 20 {
		base = base[:20]
	}
	if base == "" {
		base = "learner"
	}
	n, _ := rand.Int(rand.Reader, big.NewInt(100000))
	return fmt.Sprintf("%s-%05d", base, n.Int64())
}

// signIn finds or creates the user for an identity and starts a session.
// created is true the first time, when the account is new.
func signIn(r *req, providerName string, who identity) (created bool, err error) {
	tx, err := r.db.Begin(r.ctx())
	if err != nil {
		return false, err
	}
	defer tx.Rollback(r.ctx())
	var userID string
	err = tx.QueryRow(r.ctx(), `SELECT user_id FROM oauth_accounts WHERE provider=$1 AND provider_user_id=$2`, providerName, who.ID).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		role := "user"
		for _, a := range strings.Split(os.Getenv("ADMIN_EMAILS"), ",") {
			if strings.EqualFold(strings.TrimSpace(a), who.Email) {
				role = "admin"
			}
		}
		if who.Name == "" {
			who.Name = "Learner"
		}
		err = tx.QueryRow(r.ctx(), `INSERT INTO users (username, display_name, email, avatar_url, role) VALUES ($1,$2,$3,NULLIF($4,''),$5)
			ON CONFLICT (email) DO UPDATE SET updated_at=now() RETURNING id, xmax = 0`, newUsername(who.Name), who.Name, who.Email, who.Avatar, role).Scan(&userID, &created)
		if err != nil {
			return false, err
		}
		if providerName != "dev" {
			if _, err = tx.Exec(r.ctx(), `INSERT INTO oauth_accounts (user_id, provider, provider_user_id, email) VALUES ($1,$2,$3,$4)`, userID, providerName, who.ID, who.Email); err != nil {
				return false, err
			}
		}
	} else if err != nil {
		return false, err
	}
	if _, err = tx.Exec(r.ctx(), `INSERT INTO user_stats (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID); err != nil {
		return false, err
	}
	if _, err = tx.Exec(r.ctx(), `DELETE FROM sessions WHERE expires_at < now()`); err != nil {
		return false, err
	}
	token := randomToken()
	if _, err = tx.Exec(r.ctx(), `INSERT INTO sessions (user_id, token_hash, expires_at, user_agent) VALUES ($1,$2,$3,$4)`,
		userID, hashToken(token), time.Now().Add(sessionTTL), r.UserAgent()); err != nil {
		return false, err
	}
	if err = tx.Commit(r.ctx()); err != nil {
		return false, err
	}
	setCookie(r, sessionCookie, token, int(sessionTTL.Seconds()))
	return created, nil
}

func devLogin(r *req) (any, error) {
	if !devLoginAllowed() {
		return nil, errNotFound
	}
	var in struct{ Name string }
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(in.Name)
	if name == "" || len(name) > 40 {
		return nil, bad("Enter a name of up to 40 characters.")
	}
	// The .invalid domain cannot belong to a real OAuth account.
	slug := strings.Trim(usernameJunk.ReplaceAllString(strings.ToLower(name), "-"), "-")
	email := slug + "@dev.invalid"
	created, err := signIn(r, "dev", identity{ID: slug, Email: email, Name: name})
	if err != nil {
		return nil, err
	}
	return map[string]bool{"ok": true, "created": created}, nil
}

func logout(r *req) (any, error) {
	if c, err := r.Cookie(sessionCookie); err == nil {
		if _, err := r.db.Exec(r.ctx(), `DELETE FROM sessions WHERE token_hash=$1`, hashToken(c.Value)); err != nil {
			return nil, err
		}
	}
	setCookie(r, sessionCookie, "", -1)
	return map[string]bool{"ok": true}, nil
}
