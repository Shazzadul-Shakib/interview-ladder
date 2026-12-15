package api

import "time"

// board ranks people by points. $1 is the viewer, $2 the first day counted
// (null for all time) and $3 limits it to the viewer and who they follow.
const board = `WITH scores AS (
	SELECT u.id, u.username::text AS username, u.display_name AS "displayName", u.avatar_url AS "avatarUrl",
		CASE WHEN $2::int IS NULL THEN COALESCE(s.points_total,0)
			ELSE COALESCE((SELECT sum(points) FROM point_events e WHERE e.user_id=u.id AND e.created_at > now() - make_interval(days => $2::int)),0) END AS points,
		CASE WHEN s.last_active_day >= (now() AT TIME ZONE u.timezone)::date - 1 THEN s.streak_current ELSE 0 END AS streak
	FROM users u LEFT JOIN user_stats s ON s.user_id=u.id
	WHERE u.deleted_at IS NULL AND u.banned_at IS NULL AND u.username IS NOT NULL
		AND (CASE WHEN $3 THEN u.id=$1 OR (u.profile_public AND EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=$1 AND f.followee_id=u.id))
			ELSE u.show_on_leaderboard AND u.profile_public END))
SELECT rank() OVER (ORDER BY points DESC) AS rank, username, "displayName", "avatarUrl", points, streak,
	COALESCE(id=$1,false) AS me
FROM scores WHERE points > 0 ORDER BY points DESC, username LIMIT 100`

func leaderboard(r *req) (any, error) {
	var days any
	friends := false
	switch r.URL.Query().Get("period") {
	case "week":
		days = 7
	case "month":
		days = 30
	case "friends":
		if r.user == nil {
			return nil, errUnauthorized
		}
		friends = true
	}
	list, err := rows[Ranking](r, board, r.uid(), days, friends)
	return map[string]any{"rows": list}, err
}

func profile(r *req) (any, error) {
	var id, zone string
	var public bool
	if err := r.db.QueryRow(r.ctx(), `SELECT id::text, timezone, profile_public FROM users WHERE username=$1 AND deleted_at IS NULL AND banned_at IS NULL`,
		r.PathValue("username")).Scan(&id, &zone, &public); err != nil {
		return nil, err
	}
	mine := r.user != nil && r.user.ID == id
	if !public && !mine {
		return nil, errNotFound
	}
	u, err := one[ProfileUser](r, `SELECT username::text, display_name AS "displayName", avatar_url AS "avatarUrl", bio,
			EXISTS(SELECT 1 FROM follows WHERE follower_id=$2 AND followee_id=$1) AS following,
			(SELECT count(*) FROM follows WHERE followee_id=$1) AS followers,
			(SELECT count(*) FROM questions WHERE author_id=$1 AND status='published') AS questions,
			(SELECT count(*) FROM answers WHERE author_id=$1 AND status='published') AS answers
		FROM users WHERE id=$1`, id, r.uid())
	if err != nil {
		return nil, err
	}
	s, err := stats(r, id, zone)
	if err != nil {
		return nil, err
	}
	heat, err := rows[Day](r, heatmapSQL, id, dayIn(time.Now(), zone))
	if err != nil {
		return nil, err
	}
	earnedBadges, err := userBadges(r, id, nil)
	return map[string]any{"badges": earnedBadges, "user": u, "stats": s, "heatmap": heat, "mine": mine, "today": dayIn(time.Now(), zone).Format("2006-01-02")}, err
}

func toggleFollow(r *req) (any, error) {
	var id string
	if err := r.db.QueryRow(r.ctx(), `SELECT id::text FROM users WHERE username=$1 AND deleted_at IS NULL AND profile_public`, r.PathValue("username")).Scan(&id); err != nil {
		return nil, err
	}
	if id == r.user.ID {
		return nil, bad("You cannot follow yourself.")
	}
	tag, err := r.db.Exec(r.ctx(), `DELETE FROM follows WHERE follower_id=$1 AND followee_id=$2`, r.user.ID, id)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() > 0 {
		return map[string]bool{"following": false}, nil
	}
	_, err = r.db.Exec(r.ctx(), `INSERT INTO follows (follower_id, followee_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, r.user.ID, id)
	return map[string]bool{"following": true}, err
}
