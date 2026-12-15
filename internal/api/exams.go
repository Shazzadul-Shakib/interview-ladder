package api

import (
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// A mock interview is a saved set of questions with an optional time limit. Finishing
// one with a good score earns badges. The learner grades their own answers, as in
// practice, so a badge records effort rather than proving skill.

const passPercent = 70

type preset struct {
	Key     string   `json:"key"`
	Title   string   `json:"title"`
	Summary string   `json:"summary"`
	Topics  []string `json:"topics"`
}

var presets = []preset{
	{"frontend", "Frontend", "The browser, the language, React and how to ship fast, accessible interfaces.", []string{
		"javascript", "typescript", "web-platform", "accessibility", "react", "nextjs", "state-data", "performance",
		"ui-styling", "i18n", "frontend-system-design", "machine-coding"}},
	{"backend", "Backend", "Servers, APIs, databases, security and the systems around them.", []string{
		"nodejs", "express", "nestjs", "go", "api-design", "security", "realtime", "payments", "sql-postgres", "mongodb",
		"redis-caching", "orm", "system-design", "distributed-systems", "docker-cicd"}},
	{"fullstack", "Fullstack", "The core of both sides: language, UI, API, data and design.", []string{
		"javascript", "typescript", "react", "nextjs", "nodejs", "api-design", "security", "sql-postgres", "performance",
		"system-design", "git", "docker-cicd"}},
}

type badgeDef struct{ title, text, icon string }

// The fixed badges. A topic badge ("topic:<slug>") is built from the topic's name.
var badges = map[string]badgeDef{
	"first-interview": {"First interview", "Finished your first mock interview.", "flag"},
	"role:frontend":   {"Frontend ready", "Passed a Frontend interview of 10 or more questions.", "monitor"},
	"role:backend":    {"Backend ready", "Passed a Backend interview of 10 or more questions.", "server"},
	"role:fullstack":  {"Fullstack ready", "Passed a Fullstack interview of 10 or more questions.", "layers"},
	"perfect":         {"Flawless", "Knew every question in an interview of 10 or more.", "sparkles"},
	"speed":           {"Quick thinker", "Passed 10 or more questions in under half the time.", "zap"},
	"faang-bar":       {"Cleared the FAANG bar", "Passed 10 or more FAANG-level questions.", "mountain"},
	"marathon":        {"Marathon", "Passed an interview of 30 questions.", "route"},
}

type Badge struct {
	Key      string    `json:"key"`
	Title    string    `json:"title"`
	Text     string    `json:"text"`
	Icon     string    `json:"icon"`
	EarnedAt time.Time `json:"earnedAt"`
}

type ExamSummary struct {
	ID         string     `json:"id" db:"id"`
	Title      string     `json:"title" db:"title"`
	Preset     *string    `json:"preset" db:"preset"`
	Topics     []string   `json:"topics" db:"topics"`
	Levels     []int32    `json:"levels" db:"levels"`
	Minutes    int        `json:"minutes" db:"minutes"`
	Total      int        `json:"total" db:"total"`
	Got        int        `json:"got" db:"got"`
	Status     string     `json:"status" db:"status"`
	StartedAt  time.Time  `json:"startedAt" db:"startedAt"`
	FinishedAt *time.Time `json:"finishedAt" db:"finishedAt"`
	Seconds    *int       `json:"seconds" db:"seconds"`
}

type ExamCard struct {
	ID     string  `json:"id" db:"id"`
	Slug   string  `json:"slug" db:"slug"`
	Title  string  `json:"title" db:"title"`
	Body   string  `json:"body" db:"body"`
	Level  int     `json:"level" db:"level"`
	Kind   string  `json:"kind" db:"kind"`
	Topic  string  `json:"topic" db:"topic"`
	Answer string  `json:"answer" db:"answer"`
	Result *string `json:"result" db:"result"`
}

const examColumns = `e.id::text AS id, e.title, e.preset, e.topics, e.levels, e.minutes, e.total, e.got, e.status,
	e.started_at AS "startedAt", e.finished_at AS "finishedAt", e.seconds`

func examOptions(r *req) (any, error) { return map[string]any{"presets": presets}, nil }

func createExam(r *req) (any, error) {
	var in struct {
		Preset  string   `json:"preset"`
		Topics  []string `json:"topics"`
		Levels  []int    `json:"levels"`
		Count   int      `json:"count"`
		Minutes int      `json:"minutes"`
	}
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	if in.Count < 3 || in.Count > 50 {
		return nil, bad("Choose between 3 and 50 questions.")
	}
	if in.Minutes < 0 || in.Minutes > 180 {
		return nil, bad("Choose a time limit between 1 and 180 minutes, or none.")
	}
	levels := []int{}
	for _, l := range in.Levels {
		if l < 1 || l > 4 {
			return nil, bad("Unknown level.")
		}
		if !slices.Contains(levels, l) {
			levels = append(levels, l)
		}
	}
	if len(levels) == 0 {
		levels = []int{1, 2, 3, 4}
	}
	slices.Sort(levels)

	// A role comes from the server's list, so a badge cannot be claimed with a hand-picked set.
	title, topics, role := "", in.Topics, in.Preset
	if role != "" {
		i := slices.IndexFunc(presets, func(p preset) bool { return p.Key == role })
		if i < 0 {
			return nil, bad("Unknown role.")
		}
		title, topics = presets[i].Title+" interview", presets[i].Topics
	}
	if len(topics) == 0 || len(topics) > 60 {
		return nil, bad("Choose at least one topic.")
	}

	ctx := r.ctx()
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var ids []string
	var names []string
	res, err := tx.Query(ctx, `SELECT q.id::text, t.title FROM questions q JOIN topics t ON t.id=q.topic_id
		WHERE q.status='published' AND t.slug = ANY($1) AND q.level = ANY($2::int[]) ORDER BY random() LIMIT $3`,
		topics, levels, in.Count)
	if err != nil {
		return nil, err
	}
	for res.Next() {
		var id, name string
		if err := res.Scan(&id, &name); err != nil {
			return nil, err
		}
		ids, names = append(ids, id), append(names, name)
	}
	if err := res.Err(); err != nil {
		return nil, err
	}
	if len(ids) == 0 {
		return nil, bad("No questions match those choices. Pick more topics or levels.")
	}
	if title == "" {
		if len(topics) == 1 {
			title = names[0] + " interview"
		} else {
			title = "Custom interview"
		}
	}
	var presetArg any
	if role != "" {
		presetArg = role
	}
	var id string
	if err := tx.QueryRow(ctx, `INSERT INTO exams (user_id, title, preset, topics, levels, minutes, total)
		VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id::text`,
		r.user.ID, title, presetArg, topics, levels, in.Minutes, len(ids)).Scan(&id); err != nil {
		return nil, err
	}
	for i, q := range ids {
		if _, err := tx.Exec(ctx, `INSERT INTO exam_items (exam_id, position, question_id) VALUES ($1,$2,$3)`, id, i, q); err != nil {
			return nil, err
		}
	}
	return map[string]any{"id": id, "total": len(ids)}, tx.Commit(ctx)
}

func listExams(r *req) (any, error) {
	list, err := rows[ExamSummary](r, `SELECT `+examColumns+` FROM exams e WHERE e.user_id=$1 ORDER BY e.started_at DESC LIMIT 30`, r.user.ID)
	return map[string]any{"exams": list}, err
}

func getExam(r *req) (any, error) {
	exam, err := one[ExamSummary](r, `SELECT `+examColumns+` FROM exams e WHERE e.id=$1 AND e.user_id=$2`, r.PathValue("id"), r.user.ID)
	if err != nil {
		return nil, err
	}
	cards, err := rows[ExamCard](r, `SELECT q.id::text AS id, q.slug, q.title, q.body_html AS body, q.level, q.kind, t.title AS topic,
			COALESCE(a.body_html,'') AS answer, i.result
		FROM exam_items i JOIN questions q ON q.id=i.question_id JOIN topics t ON t.id=q.topic_id
		LEFT JOIN LATERAL (SELECT body_html FROM answers WHERE question_id=q.id AND status='published'
			ORDER BY is_editorial DESC, likes_count DESC LIMIT 1) a ON true
		WHERE i.exam_id=$1 ORDER BY i.position`, exam.ID)
	if err != nil {
		return nil, err
	}
	badges, err := examBadges(r, exam.ID)
	return map[string]any{"exam": exam, "cards": cards, "badges": badges}, err
}

func answerExam(r *req) (any, error) {
	var in struct {
		QuestionID string `json:"questionId"`
		Result     string `json:"result"`
	}
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	if in.Result != "got" && in.Result != "again" && in.Result != "skipped" {
		return nil, bad("result must be got, again or skipped.")
	}
	tag, err := r.db.Exec(r.ctx(), `UPDATE exam_items i SET result=$3 FROM exams e
		WHERE e.id=i.exam_id AND e.id=$1 AND e.user_id=$2 AND e.status='active' AND i.question_id=$4
		AND (e.minutes=0 OR now() < e.started_at + make_interval(mins => e.minutes) + interval '30 seconds')`,
		r.PathValue("id"), r.user.ID, in.Result, in.QuestionID)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, bad("This interview is over or the question is not part of it.")
	}
	return map[string]bool{"ok": true}, nil
}

// earned lists the badges an interview deserves, given its final numbers.
func earned(e ExamSummary, got, seconds int) []string {
	out := []string{"first-interview"}
	percent := got * 100 / e.Total
	passed, big := percent >= passPercent, e.Total >= 10
	if e.Total < 5 {
		out = nil
	}
	if e.Preset != nil && passed && big {
		out = append(out, "role:"+*e.Preset)
	}
	if e.Preset == nil && len(e.Topics) == 1 && percent >= 80 && big {
		out = append(out, "topic:"+e.Topics[0])
	}
	if big && got == e.Total {
		out = append(out, "perfect")
	}
	if big && passed && e.Minutes > 0 && seconds*2 <= e.Minutes*60 {
		out = append(out, "speed")
	}
	if big && passed && len(e.Levels) == 1 && e.Levels[0] == 4 {
		out = append(out, "faang-bar")
	}
	if e.Total >= 30 && passed {
		out = append(out, "marathon")
	}
	return out
}

func finishExam(r *req) (any, error) {
	ctx := r.ctx()
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	res, err := tx.Query(ctx, `SELECT `+examColumns+` FROM exams e WHERE e.id=$1 AND e.user_id=$2 FOR UPDATE`, r.PathValue("id"), r.user.ID)
	if err != nil {
		return nil, err
	}
	exam, err := pgx.CollectExactlyOneRow(res, pgx.RowToStructByName[ExamSummary])
	if err != nil {
		return nil, err
	}
	if exam.Status == "finished" { // finishing twice changes nothing
		return map[string]any{"exam": exam, "badges": []Badge{}}, nil
	}
	var got int
	if err := tx.QueryRow(ctx, `SELECT count(*) FILTER (WHERE result='got') FROM exam_items WHERE exam_id=$1`, exam.ID).Scan(&got); err != nil {
		return nil, err
	}
	// Time is measured here, and capped at the limit, so a slow tab cannot gain or lose a badge.
	seconds := int(time.Since(exam.StartedAt).Seconds())
	if exam.Minutes > 0 {
		seconds = min(seconds, exam.Minutes*60)
	}
	if err := tx.QueryRow(ctx, `UPDATE exams SET status='finished', got=$2, seconds=$3, finished_at=now() WHERE id=$1
		RETURNING finished_at`, exam.ID, got, seconds).Scan(&exam.FinishedAt); err != nil {
		return nil, err
	}
	exam.Status, exam.Got, exam.Seconds = "finished", got, &seconds

	var fresh []string
	for _, key := range earned(exam, got, seconds) {
		tag, err := tx.Exec(ctx, `INSERT INTO user_badges (user_id, badge, exam_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, r.user.ID, key, exam.ID)
		if err != nil {
			return nil, err
		}
		if tag.RowsAffected() == 1 {
			fresh = append(fresh, key)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	list, err := userBadges(r, r.user.ID, fresh)
	return map[string]any{"exam": exam, "badges": list}, err
}

// badgeFrom builds the public form of a stored badge, or false if it is no longer defined.
func badgeFrom(key, topic string, at time.Time) (Badge, bool) {
	if slug, ok := strings.CutPrefix(key, "topic:"); ok && slug != "" {
		if topic == "" {
			topic = slug
		}
		return Badge{key, topic + " pro", "Scored 80% or more on a " + topic + " interview of 10 or more questions.", "award", at}, true
	}
	def, ok := badges[key]
	return Badge{key, def.title, def.text, def.icon, at}, ok
}

// userBadges lists a person's badges, newest first; only restricts it to those keys.
func userBadges(r *req, userID string, only []string) ([]Badge, error) {
	res, err := r.db.Query(r.ctx(), `SELECT b.badge, COALESCE(t.title,''), b.earned_at FROM user_badges b
		LEFT JOIN topics t ON b.badge = 'topic:' || t.slug WHERE b.user_id=$1 ORDER BY b.earned_at DESC, b.badge`, userID)
	if err != nil {
		return nil, err
	}
	defer res.Close()
	out := []Badge{}
	for res.Next() {
		var key, topic string
		var at time.Time
		if err := res.Scan(&key, &topic, &at); err != nil {
			return nil, err
		}
		if only != nil && !slices.Contains(only, key) {
			continue
		}
		if b, ok := badgeFrom(key, topic, at); ok {
			out = append(out, b)
		}
	}
	return out, res.Err()
}

// examBadges lists the badges one interview earned.
func examBadges(r *req, examID string) ([]Badge, error) {
	var keys []string
	res, err := r.db.Query(r.ctx(), `SELECT badge FROM user_badges WHERE exam_id=$1 AND user_id=$2`, examID, r.user.ID)
	if err != nil {
		return nil, err
	}
	keys, err = pgx.CollectRows(res, pgx.RowTo[string])
	if err != nil || len(keys) == 0 {
		return []Badge{}, err
	}
	return userBadges(r, r.user.ID, keys)
}
