package api

import (
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

// The public part of the catalog is the same for everyone and changes rarely.
var catalogCache struct {
	sync.Mutex
	until  time.Time
	topics []Topic
}

func publicTopics(r *req) ([]Topic, error) {
	catalogCache.Lock()
	defer catalogCache.Unlock()
	if time.Now().Before(catalogCache.until) {
		return catalogCache.topics, nil
	}
	topics, err := rows[Topic](r, `SELECT tr.slug AS track, tr.title AS "trackTitle", tr.summary AS "trackSummary",
			t.slug, t.title, t.summary_html AS summary,
			count(q.id) AS total,
			count(q.id) FILTER (WHERE q.level=1) AS basic, count(q.id) FILTER (WHERE q.level=2) AS mid,
			count(q.id) FILTER (WHERE q.level=3) AS advanced, count(q.id) FILTER (WHERE q.level=4) AS faang,
			-- One editorial question from each level, to show what the topic asks.
			(SELECT COALESCE(json_agg(s ORDER BY s.level), '[]') FROM (
				SELECT DISTINCT ON (level) slug, title, level FROM questions
				WHERE topic_id=t.id AND status='published' AND source<>'community' ORDER BY level, title) s) AS samples,
			0 AS known, NULL::timestamptz AS "lastAt"
		FROM topics t JOIN tracks tr ON tr.id=t.track_id
		LEFT JOIN questions q ON q.topic_id=t.id AND q.status='published'
		GROUP BY t.id, tr.id ORDER BY tr.sort_order, t.sort_order`)
	if err == nil {
		catalogCache.topics, catalogCache.until = topics, time.Now().Add(time.Minute)
	}
	return topics, err
}

func catalog(r *req) (any, error) {
	shared, err := publicTopics(r)
	if err != nil {
		return nil, err
	}
	topics := slices.Clone(shared) // the cached slice is shared between requests
	if r.user == nil {
		return map[string]any{"topics": topics}, nil
	}
	progress, err := rows[topicKnown](r, `SELECT t.slug, count(*) FILTER (WHERE p.state='known') AS known, max(p.updated_at) AS "lastAt"
		FROM progress p JOIN questions q ON q.id=p.question_id AND q.status='published' JOIN topics t ON t.id=q.topic_id
		WHERE p.user_id=$1 GROUP BY t.slug`, r.user.ID)
	if err != nil {
		return nil, err
	}
	mine := map[string]topicKnown{}
	for _, p := range progress {
		mine[p.Slug] = p
	}
	for i := range topics {
		topics[i].Known, topics[i].LastAt = mine[topics[i].Slug].Known, mine[topics[i].Slug].LastAt
	}
	return map[string]any{"topics": topics}, nil
}

const questionList = `SELECT q.id::text AS id, q.slug, q.title, q.level, q.kind, q.source, q.likes_count AS likes,
	q.answers_count AS answers, p.state, t.title AS topic, t.slug AS "topicSlug"
	FROM questions q JOIN topics t ON t.id=q.topic_id
	LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=$1`

func topic(r *req) (any, error) {
	slug := r.PathValue("slug")
	var found []TopicDetail
	var questions []QuestionRow
	err := batch(r,
		into(&found, `SELECT t.slug, t.title, t.summary_html AS summary, t.level_guide_html AS "levelGuide", tr.title AS track
			FROM topics t JOIN tracks tr ON tr.id=t.track_id WHERE t.slug=$1`, slug),
		into(&questions, questionList+` WHERE t.slug=$2 AND q.status='published' ORDER BY q.level, q.source DESC, q.created_at, q.title`, r.uid(), slug))
	if err != nil {
		return nil, err
	}
	if len(found) == 0 {
		return nil, errNotFound
	}
	return map[string]any{"topic": found[0], "questions": questions}, nil
}

// clip makes text safe to send to Postgres and cuts it to max characters.
func clip(s string, max int) string {
	s = strings.ReplaceAll(strings.ToValidUTF8(s, ""), "\x00", "")
	if runes := []rune(s); len(runes) > max {
		return string(runes[:max])
	}
	return s
}

func search(r *req) (any, error) {
	term := strings.TrimSpace(r.URL.Query().Get("q"))
	term = clip(term, 200)
	level, _ := strconv.Atoi(r.URL.Query().Get("level"))
	if term == "" {
		return map[string]any{"questions": []any{}}, nil
	}
	like := "%" + strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(term) + "%"
	qs, err := rows[QuestionRow](r, questionList+` WHERE q.status='published' AND ($4=0 OR q.level=$4)
			AND (q.search @@ websearch_to_tsquery('english',$2) OR q.title ILIKE $3)
		ORDER BY ts_rank(q.search, websearch_to_tsquery('english',$2)) DESC, q.title LIMIT 60`, r.uid(), term, like, level)
	return map[string]any{"questions": qs}, err
}

func question(r *req) (any, error) {
	key := r.PathValue("key")
	var found []Question
	var answers []Answer
	var near []QuestionLink
	err := batch(r,
		into(&found, `SELECT q.id::text AS id, q.slug, q.title, q.body_html AS body, q.level, q.kind, q.source,
			q.likes_count AS likes, t.title AS topic, t.slug AS "topicSlug", u.username::text AS author,
			COALESCE(q.author_id=$2, false) AS mine,
			p.state, COALESCE(n.body_html,'') AS note,
			EXISTS(SELECT 1 FROM likes l WHERE l.user_id=$2 AND l.target_type='question' AND l.target_id=q.id) AS liked,
			EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id=$2 AND b.question_id=q.id) AS bookmarked
		FROM questions q JOIN topics t ON t.id=q.topic_id
		LEFT JOIN users u ON u.id=q.author_id
		LEFT JOIN progress p ON p.question_id=q.id AND p.user_id=$2
		LEFT JOIN notes n ON n.question_id=q.id AND n.user_id=$2
		WHERE q.slug=$1 AND q.status='published'`, key, r.uid()),
		into(&answers, `SELECT a.id::text AS id, a.body_html AS body, a.is_editorial AS editorial, a.likes_count AS likes,
			u.username::text AS author, u.display_name AS "authorName", COALESCE(a.author_id=$2,false) AS mine,
			EXISTS(SELECT 1 FROM likes l WHERE l.user_id=$2 AND l.target_type='answer' AND l.target_id=a.id) AS liked
		FROM answers a LEFT JOIN users u ON u.id=a.author_id
		WHERE a.question_id=(SELECT id FROM questions WHERE slug=$1) AND a.status='published'
			ORDER BY a.is_editorial DESC, a.likes_count DESC, a.created_at`, key, r.uid()),
		// Neighbours in the same topic and level, for previous / next.
		into(&near, `SELECT q2.slug, q2.title FROM questions q2
			WHERE q2.topic_id=(SELECT topic_id FROM questions WHERE slug=$1) AND q2.status='published'
			ORDER BY q2.level, q2.source DESC, q2.created_at, q2.title`, key))
	if err != nil {
		return nil, err
	}
	if len(found) == 0 {
		return nil, errNotFound
	}
	q := found[0]
	var prev, next *QuestionLink
	if i := slices.IndexFunc(near, func(n QuestionLink) bool { return n.Slug == q.Slug }); i >= 0 {
		if i > 0 {
			prev = &near[i-1]
		}
		if i+1 < len(near) {
			next = &near[i+1]
		}
	}
	return map[string]any{"question": q, "answers": answers, "prev": prev, "next": next}, nil
}

func sitemap(r *req) (any, error) {
	topics, err := rows[SlugRef](r, `SELECT slug FROM topics ORDER BY sort_order`)
	if err != nil {
		return nil, err
	}
	qs, err := rows[SlugRef](r, `SELECT slug FROM questions WHERE status='published' ORDER BY slug LIMIT 45000`)
	return map[string]any{"topics": topics, "questions": qs}, err
}
