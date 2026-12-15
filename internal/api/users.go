package api

import (
	"regexp"
	"strings"
	"time"
	_ "time/tzdata" // streak days need time zones even in a minimal image
	"unicode/utf8"

	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

func getMe(r *req) (any, error) {
	if r.user == nil {
		return map[string]any{"user": nil}, nil
	}
	return map[string]any{"user": r.user, "stats": r.user.stats}, nil
}

var usernameOK = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{2,29}$`)

func updateMe(r *req) (any, error) {
	in := struct {
		Username      string `json:"username"`
		DisplayName   string `json:"displayName"`
		Bio           string `json:"bio"`
		Timezone      string `json:"timezone"`
		DailyGoal     int    `json:"dailyGoal"`
		ProfilePublic bool   `json:"profilePublic"`
		OnLeaderboard bool   `json:"onLeaderboard"`
	}{r.user.Username, r.user.DisplayName, r.user.Bio, r.user.Timezone, r.user.DailyGoal, r.user.ProfilePublic, r.user.OnLeaderboard}
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	in.DisplayName = strings.TrimSpace(in.DisplayName)
	switch {
	case !usernameOK.MatchString(in.Username):
		return nil, bad("Usernames are 3-30 lowercase letters, numbers or hyphens.")
	case in.DisplayName == "" || utf8.RuneCountInString(in.DisplayName) > 60:
		return nil, bad("Enter a display name of up to 60 characters.")
	case utf8.RuneCountInString(in.Bio) > 300:
		return nil, bad("Keep the bio under 300 characters.")
	case in.DailyGoal < 1 || in.DailyGoal > 200:
		return nil, bad("The daily goal is between 1 and 200.")
	}
	if _, err := time.LoadLocation(in.Timezone); err != nil || in.Timezone == "" || in.Timezone == "Local" {
		return nil, bad("Unknown time zone.")
	}
	// A time zone can change once a day, so a streak cannot be stretched by hopping zones.
	tag, err := r.db.Exec(r.ctx(), `UPDATE users SET username=$2, display_name=$3, bio=$4, daily_goal=$6, profile_public=$7,
			show_on_leaderboard=$8, updated_at=now(), timezone=$5,
			timezone_changed_at = CASE WHEN timezone<>$5 THEN now() ELSE timezone_changed_at END
		WHERE id=$1 AND (timezone=$5 OR timezone='UTC' OR timezone_changed_at IS NULL OR timezone_changed_at < now() - interval '1 day')`,
		r.user.ID, in.Username, in.DisplayName, in.Bio, in.Timezone, in.DailyGoal, in.ProfilePublic, in.OnLeaderboard)
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return nil, bad("That username is taken.")
	}
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, bad("You can change your time zone once a day.")
	}
	return map[string]bool{"ok": true}, nil
}

// deleteMe removes personal data and keeps published contributions, unattributed.
func deleteMe(r *req) (any, error) {
	tx, err := r.db.Begin(r.ctx())
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(r.ctx())
	for _, sql := range []string{
		`UPDATE questions SET likes_count=likes_count-1 WHERE id IN (SELECT target_id FROM likes WHERE user_id=$1 AND target_type='question')`,
		`UPDATE answers SET likes_count=likes_count-1 WHERE id IN (SELECT target_id FROM likes WHERE user_id=$1 AND target_type='answer')`,
		`DELETE FROM likes WHERE user_id=$1`, `DELETE FROM reports WHERE reporter_id=$1`,
		`DELETE FROM sessions WHERE user_id=$1`, `DELETE FROM oauth_accounts WHERE user_id=$1`,
		`DELETE FROM notes WHERE user_id=$1`, `DELETE FROM bookmarks WHERE user_id=$1`,
		`DELETE FROM progress WHERE user_id=$1`, `DELETE FROM review_log WHERE user_id=$1`,
		`DELETE FROM point_events WHERE user_id=$1`, `DELETE FROM daily_activity WHERE user_id=$1`,
		`DELETE FROM user_stats WHERE user_id=$1`, `DELETE FROM follows WHERE follower_id=$1 OR followee_id=$1`,
		`UPDATE users SET username=NULL, email=NULL, avatar_url=NULL, bio='', display_name='Deleted user',
			profile_public=false, show_on_leaderboard=false, deleted_at=now() WHERE id=$1`,
	} {
		if _, err := tx.Exec(r.ctx(), sql, r.user.ID); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(r.ctx()); err != nil {
		return nil, err
	}
	setCookie(r, sessionCookie, "", -1)
	return map[string]bool{"ok": true}, nil
}
