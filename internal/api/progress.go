package api

import (
	"context"
	"errors"
	"math"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
)

// schedule is a small spaced-repetition rule (after SM-2). It returns the new
// interval in days, the new ease and the delay until the question is due.
func schedule(intervalDays int, ease float64, got bool) (int, float64, time.Duration) {
	if !got {
		return 0, math.Max(1.3, ease-0.2), 10 * time.Minute
	}
	next := 1
	switch {
	case intervalDays == 1:
		next = 3
	case intervalDays > 1:
		next = int(math.Round(float64(intervalDays) * ease))
	}
	next = min(next, 180)
	return next, math.Min(2.8, ease+0.05), time.Duration(next) * 24 * time.Hour
}

// streak returns the streak after activity on today, given the last active day.
func streak(current int, last *time.Time, today time.Time) int {
	switch {
	case last == nil:
		return 1
	case last.Equal(today):
		return max(current, 1)
	case last.Equal(today.AddDate(0, 0, -1)):
		return current + 1
	}
	return 1
}

// dayIn is the calendar date of t in the zone, as midnight UTC (how pgx reads a date).
func dayIn(t time.Time, zone string) time.Time {
	loc, err := time.LoadLocation(zone)
	if err != nil {
		loc = time.UTC
	}
	y, m, d := t.In(loc).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

var knownPoints = [6]int{0, 5, 10, 15, 25, 25}

// award adds points once per (user, kind, ref) and returns the points added.
func award(ctx context.Context, tx pgx.Tx, userID, kind, ref string, points int) (int, error) {
	tag, err := tx.Exec(ctx, `INSERT INTO point_events (user_id, kind, ref, points) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, userID, kind, ref, points)
	if err != nil || tag.RowsAffected() == 0 {
		return 0, err
	}
	_, err = tx.Exec(ctx, `INSERT INTO user_stats (user_id, points_total) VALUES ($1,$2)
		ON CONFLICT (user_id) DO UPDATE SET points_total = user_stats.points_total + $2, updated_at = now()`, userID, points)
	return points, err
}

// activity records one action today, extending the streak.
func activity(ctx context.Context, tx pgx.Tx, userID, zone string, points int, now time.Time) error {
	today := dayIn(now, zone)
	if _, err := tx.Exec(ctx, `INSERT INTO user_stats (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID); err != nil {
		return err
	}
	var current int
	var last *time.Time
	if err := tx.QueryRow(ctx, `SELECT streak_current, last_active_day FROM user_stats WHERE user_id=$1 FOR UPDATE`, userID).Scan(&current, &last); err != nil {
		return err
	}
	next := streak(current, last, today)
	if _, err := tx.Exec(ctx, `UPDATE user_stats SET streak_current=$2, streak_longest=GREATEST(streak_longest,$2),
		streak_started_on = CASE WHEN $2=1 THEN $3::date ELSE streak_started_on END,
		last_active_day=$3::date, updated_at=now() WHERE user_id=$1`, userID, next, today); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `INSERT INTO daily_activity (user_id, day, actions, points) VALUES ($1,$2,1,$3)
		ON CONFLICT (user_id, day) DO UPDATE SET actions = daily_activity.actions + 1, points = daily_activity.points + $3`, userID, today, points)
	return err
}

func review(r *req) (any, error) {
	var in struct {
		QuestionID string `json:"questionId"`
		Result     string `json:"result"`
		Mode       string `json:"mode"`
	}
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	if in.Result != "got" && in.Result != "again" {
		return nil, bad("result must be got or again.")
	}
	switch in.Mode {
	case "study", "flashcards", "review", "mock", "daily":
	default:
		return nil, bad("Unknown mode.")
	}
	ctx, now, got := r.ctx(), time.Now(), in.Result == "got"
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var level int
	if err := tx.QueryRow(ctx, `SELECT level FROM questions WHERE id=$1 AND status='published'`, in.QuestionID).Scan(&level); err != nil {
		return nil, err
	}
	interval, ease := 0, 2.5
	var state string
	var dueAt, firstKnown *time.Time
	err = tx.QueryRow(ctx, `SELECT interval_days, ease::float8, state, due_at, first_known_at FROM progress WHERE user_id=$1 AND question_id=$2 FOR UPDATE`,
		r.user.ID, in.QuestionID).Scan(&interval, &ease, &state, &dueAt, &firstKnown)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	// "Got it" on a card that is already known and not yet due changes nothing,
	// so clicking again cannot push the next review further out.
	if got && state == "known" && dueAt != nil && dueAt.After(now) {
		return map[string]any{"points": 0, "state": state, "dueInDays": int(math.Ceil(dueAt.Sub(now).Hours() / 24))}, nil
	}
	// A card counts towards the daily goal and the streak once a day.
	var seenToday bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM review_log WHERE user_id=$1 AND question_id=$2 AND (created_at AT TIME ZONE $3)::date=$4::date)`,
		r.user.ID, in.QuestionID, r.user.Timezone, dayIn(now, r.user.Timezone)).Scan(&seenToday); err != nil {
		return nil, err
	}
	interval, ease, wait := schedule(interval, ease, got)
	known := 0
	state = "learning"
	if got {
		state, known = "known", 1
	}
	if _, err := tx.Exec(ctx, `INSERT INTO progress (user_id, question_id, state, times_seen, times_known, ease, interval_days, due_at, last_result, first_known_at)
		VALUES ($1,$2,$3,1,$4,$5,$6,$7,$8, CASE WHEN $4=1 THEN now() END)
		ON CONFLICT (user_id, question_id) DO UPDATE SET state=$3, times_seen=progress.times_seen+1, times_known=progress.times_known+$4,
			ease=$5, interval_days=$6, due_at=$7, last_result=$8, first_known_at=COALESCE(progress.first_known_at, CASE WHEN $4=1 THEN now() END), updated_at=now()`,
		r.user.ID, in.QuestionID, state, known, ease, interval, now.Add(wait), in.Result); err != nil {
		return nil, err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO review_log (user_id, question_id, result, mode) VALUES ($1,$2,$3,$4)`, r.user.ID, in.QuestionID, in.Result, in.Mode); err != nil {
		return nil, err
	}
	points := 0
	if got {
		if firstKnown == nil {
			points, err = award(ctx, tx, r.user.ID, "known", in.QuestionID, knownPoints[level])
		} else {
			points, err = award(ctx, tx, r.user.ID, "review", in.QuestionID+":"+dayIn(now, r.user.Timezone).Format("2006-01-02"), 2)
		}
		if err != nil {
			return nil, err
		}
	}
	if !seenToday {
		if err := activity(ctx, tx, r.user.ID, r.user.Timezone, points, now); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return map[string]any{"points": points, "state": state, "dueInDays": interval}, nil
}

func clearProgress(r *req) (any, error) {
	_, err := r.db.Exec(r.ctx(), `DELETE FROM progress WHERE user_id=$1 AND question_id=$2`, r.user.ID, r.PathValue("id"))
	return map[string]bool{"ok": true}, err
}

func stats(r *req, userID, zone string) (ProfileStats, error) {
	s, err := one[ProfileStats](r, `SELECT COALESCE(s.points_total,0) AS points, COALESCE(s.streak_current,0) AS streak,
			COALESCE(s.streak_longest,0) AS longest, s.last_active_day AS "lastActive",
			(SELECT count(*) FROM progress p WHERE p.user_id=u.id AND p.state='known') AS known,
			COALESCE((SELECT actions FROM daily_activity d WHERE d.user_id=u.id AND d.day=$2::date),0) AS today
		FROM users u LEFT JOIN user_stats s ON s.user_id=u.id WHERE u.id=$1`, userID, dayIn(time.Now(), zone))
	// A streak that missed yesterday is over, even though the row still holds it.
	if s.LastActive == nil || s.LastActive.Before(dayIn(time.Now(), zone).AddDate(0, 0, -1)) {
		s.Streak = 0
	}
	return s, err
}

const heatmapSQL = `SELECT to_char(day,'YYYY-MM-DD') AS day, actions, points FROM daily_activity
	WHERE user_id=$1 AND day > $2::date - 371 ORDER BY day`

// topicProgress lists every topic with how many of its questions the user knows.
const topicProgress = `SELECT t.slug, t.title, tr.title AS track,
	count(q.id) AS total, count(p.question_id) FILTER (WHERE p.state='known') AS known,
	count(p.question_id) AS seen, max(p.updated_at) AS "lastAt"
	FROM topics t JOIN tracks tr ON tr.id=t.track_id
	LEFT JOIN questions q ON q.topic_id=t.id AND q.status='published'
	LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=$1
	GROUP BY t.id, tr.id ORDER BY t.sort_order`

func dashboard(r *req) (any, error) {
	var days []Day
	var topics []TopicProgress
	var friends []Friend
	var bookmarks []Bookmark
	err := batch(r,
		into(&days, heatmapSQL, r.user.ID, dayIn(time.Now(), r.user.Timezone)),
		into(&topics, topicProgress, r.user.ID),
		into(&friends, `SELECT u.username::text, u.display_name AS "displayName", u.avatar_url AS "avatarUrl",
			COALESCE(s.points_total,0) AS points,
			CASE WHEN s.last_active_day >= (now() AT TIME ZONE u.timezone)::date - 1 THEN s.streak_current ELSE 0 END AS streak,
			(SELECT count(*) FROM progress p WHERE p.user_id=u.id AND p.state='known') AS known
		FROM follows f JOIN users u ON u.id=f.followee_id LEFT JOIN user_stats s ON s.user_id=u.id
		WHERE f.follower_id=$1 AND u.profile_public AND u.deleted_at IS NULL ORDER BY points DESC LIMIT 50`, r.user.ID),
		into(&bookmarks, `SELECT q.slug, q.title, q.level FROM bookmarks b JOIN questions q ON q.id=b.question_id
		WHERE b.user_id=$1 AND q.status='published' ORDER BY b.created_at DESC LIMIT 20`, r.user.ID))
	if err != nil {
		return nil, err
	}
	earnedBadges, err := userBadges(r, r.user.ID, nil)
	if err != nil {
		return nil, err
	}
	return map[string]any{"badges": earnedBadges, "stats": r.user.stats, "heatmap": days, "topics": topics, "friends": friends, "bookmarks": bookmarks,
		"today": dayIn(time.Now(), r.user.Timezone).Format("2006-01-02")}, nil
}

// practice returns up to 30 cards, each with its model answer.
func practice(r *req) (any, error) {
	q := r.URL.Query()
	scope, level := q.Get("scope"), 0
	if v := q.Get("level"); v != "" {
		level, _ = strconv.Atoi(v)
	}
	limit, err := strconv.Atoi(q.Get("limit"))
	if err != nil || limit < 1 || limit > 30 {
		limit = 20
	}
	where, order := "true", "random()"
	switch scope {
	case "due":
		where, order = "p.due_at <= now()", "p.due_at"
	case "new":
		where, order = "p.question_id IS NULL", "q.level, t.sort_order, random()"
	case "bookmarked":
		where = "EXISTS (SELECT 1 FROM bookmarks b WHERE b.user_id=$1 AND b.question_id=q.id)"
	case "", "all":
		order = "(p.state = 'known') NULLS FIRST, random()"
	default:
		return nil, bad("Unknown scope.")
	}
	cards, err := rows[Card](r, `SELECT q.id::text AS id, q.slug, q.title, q.body_html AS body, q.level, q.kind, t.title AS topic,
			COALESCE(a.body_html,'') AS answer, p.state
		FROM questions q JOIN topics t ON t.id=q.topic_id
		LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=$1
		LEFT JOIN LATERAL (SELECT body_html FROM answers WHERE question_id=q.id AND status='published'
			ORDER BY is_editorial DESC, likes_count DESC LIMIT 1) a ON true
		WHERE q.status='published' AND ($2='' OR t.slug=$2) AND ($3=0 OR q.level=$3)
			AND ($5='' OR q.kind = ANY(string_to_array($5,','))) AND `+where+`
		ORDER BY `+order+` LIMIT $4`, r.user.ID, q.Get("topic"), level, limit, q.Get("kind"))
	return map[string]any{"cards": cards}, err
}
