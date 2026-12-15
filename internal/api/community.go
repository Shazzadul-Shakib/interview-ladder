package api

import (
	"context"
	"errors"
	"html"
	"net/http"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/microcosm-cc/bluemonday"

	"interview-ladder/internal/content"
)

// richText is the allow-list for everything the editor can produce.
var richText = func() *bluemonday.Policy {
	p := bluemonday.NewPolicy()
	p.AllowElements("p", "br", "h2", "h3", "h4", "strong", "em", "s", "u", "mark", "code", "pre", "blockquote", "ul", "ol", "li", "hr")
	p.AllowAttrs("start").Matching(bluemonday.Integer).OnElements("ol")
	p.AllowAttrs("class").Matching(regexp.MustCompile(`^language-[a-z0-9+-]+$`)).OnElements("code")
	p.AllowStandardURLs()
	p.AllowURLSchemes("http", "https", "mailto")
	p.AllowAttrs("href").OnElements("a")
	p.RequireNoFollowOnLinks(true)
	p.RequireNoReferrerOnLinks(true)
	p.AddTargetBlankToFullyQualifiedLinks(true)
	return p
}()

var (
	tags      = regexp.MustCompile(`<[^>]*>`)
	blockEnds = regexp.MustCompile(`</(p|li|h[2-4]|pre|blockquote)>|<br\s*/?>`)
)

// cleanHTML sanitises editor output and returns it with its plain text.
func cleanHTML(src string, max int) (safe, text string, err error) {
	if len(src) > max {
		return "", "", bad("That is too long.")
	}
	safe = strings.TrimSpace(richText.Sanitize(src))
	text = strings.TrimSpace(html.UnescapeString(tags.ReplaceAllString(blockEnds.ReplaceAllString(safe, "$0\n"), "")))
	return safe, text, nil
}

const dailyContributions = 30

// contribute runs write in a transaction, then records points and activity.
func contribute(r *req, kind string, points int, write func(context.Context, pgx.Tx) (ref string, out any, err error)) (any, error) {
	ctx := r.ctx()
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var today int
	if err := tx.QueryRow(ctx, `SELECT count(*) FROM point_events WHERE user_id=$1 AND kind IN ('question','answer') AND created_at > now() - interval '1 day'`, r.user.ID).Scan(&today); err != nil {
		return nil, err
	}
	if today >= dailyContributions {
		return nil, &apiError{429, "daily_limit", "You reached today's contribution limit."}
	}
	ref, out, err := write(ctx, tx)
	if err != nil {
		return nil, err
	}
	got, err := award(ctx, tx, r.user.ID, kind, ref, points)
	if err != nil {
		return nil, err
	}
	if got > 0 {
		if _, err := tx.Exec(ctx, `UPDATE user_stats SET contributions_count=contributions_count+1 WHERE user_id=$1`, r.user.ID); err != nil {
			return nil, err
		}
		if err := activity(ctx, tx, r.user.ID, r.user.Timezone, got, time.Now()); err != nil {
			return nil, err
		}
	}
	return out, tx.Commit(ctx)
}

func createQuestion(r *req) (any, error) {
	var in struct {
		Topic  string `json:"topic"`
		Level  int    `json:"level"`
		Title  string `json:"title"`
		Body   string `json:"body"`
		Answer string `json:"answer"`
	}
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	in.Title = strings.Join(strings.Fields(in.Title), " ")
	if n := utf8.RuneCountInString(in.Title); n < 10 || n > 250 {
		return nil, bad("Write a question title of 10 to 250 characters.")
	}
	if in.Level < 1 || in.Level > len(content.Levels) {
		return nil, bad("Choose a level.")
	}
	body, bodyText, err := cleanHTML(in.Body, 40_000)
	if err != nil {
		return nil, err
	}
	answer, answerText, err := cleanHTML(in.Answer, 80_000)
	if err != nil {
		return nil, err
	}
	return contribute(r, "question", 20, func(ctx context.Context, tx pgx.Tx) (string, any, error) {
		var topicID string
		if err := tx.QueryRow(ctx, `SELECT id FROM topics WHERE slug=$1`, in.Topic).Scan(&topicID); err != nil {
			return "", nil, bad("Choose a topic.")
		}
		var duplicate bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM questions WHERE topic_id=$1 AND status IN ('published','hidden') AND lower(title)=lower($2))`, topicID, in.Title).Scan(&duplicate); err != nil {
			return "", nil, err
		}
		if duplicate {
			return "", nil, bad("This topic already has that question.")
		}
		slug := content.Slugify(in.Title) + "-" + strings.ToLower(usernameJunk.ReplaceAllString(strings.ToLower(randomToken()), ""))[:6]
		var id string
		if err := tx.QueryRow(ctx, `INSERT INTO questions (slug, topic_id, level, kind, format, title, body_html, body_text, source, author_id, status, published_at)
			VALUES ($1,$2,$3,'concept','flashcard',$4,$5,$6,'community',$7,'published',now()) RETURNING id`,
			slug, topicID, in.Level, in.Title, body, bodyText, r.user.ID).Scan(&id); err != nil {
			return "", nil, err
		}
		if answerText != "" {
			if _, err := tx.Exec(ctx, `INSERT INTO answers (question_id, author_id, body_html, body_text) VALUES ($1,$2,$3,$4)`, id, r.user.ID, answer, answerText); err != nil {
				return "", nil, err
			}
			if _, err := tx.Exec(ctx, `UPDATE questions SET answers_count=1 WHERE id=$1`, id); err != nil {
				return "", nil, err
			}
		}
		return id, map[string]string{"slug": slug}, nil
	})
}

// deleteQuestion archives a community question; only its author or staff may.
func deleteQuestion(r *req) (any, error) {
	tag, err := r.db.Exec(r.ctx(), `UPDATE questions SET status='archived', updated_at=now() WHERE id=$1 AND source='community' AND (author_id=$2 OR $3)`,
		r.PathValue("key"), r.user.ID, r.user.staff())
	if err == nil && tag.RowsAffected() == 0 {
		return nil, errForbidden
	}
	return map[string]bool{"ok": true}, err
}

// saveAnswer creates or replaces the user's one answer to a question.
func saveAnswer(r *req) (any, error) {
	var in struct{ Body string }
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	body, text, err := cleanHTML(in.Body, 80_000)
	if err != nil {
		return nil, err
	}
	if utf8.RuneCountInString(text) < 10 {
		return nil, bad("Write at least a sentence.")
	}
	id := r.PathValue("key")
	return contribute(r, "answer", 10, func(ctx context.Context, tx pgx.Tx) (string, any, error) {
		var found string
		if err := tx.QueryRow(ctx, `SELECT id FROM questions WHERE id=$1 AND status='published' FOR UPDATE`, id).Scan(&found); err != nil {
			return "", nil, err
		}
		var hidden bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM answers WHERE question_id=$1 AND author_id=$2 AND NOT is_editorial AND status='hidden')`,
			id, r.user.ID).Scan(&hidden); err != nil {
			return "", nil, err
		}
		if hidden {
			return "", nil, &apiError{http.StatusForbidden, "hidden", "A moderator hid your answer to this question."}
		}
		if _, err := tx.Exec(ctx, `INSERT INTO answers (question_id, author_id, body_html, body_text) VALUES ($1,$2,$3,$4)
			ON CONFLICT (question_id, author_id) WHERE NOT is_editorial DO UPDATE SET body_html=$3, body_text=$4, edited_at=now(), updated_at=now()`,
			id, r.user.ID, body, text); err != nil {
			return "", nil, err
		}
		_, err := tx.Exec(ctx, recountAnswers, id)
		return id, map[string]bool{"ok": true}, err
	})
}

const recountAnswers = `UPDATE questions SET answers_count=(SELECT count(*) FROM answers WHERE question_id=$1 AND status='published') WHERE id=$1`

// deleteAnswer removes an answer. A hidden one stays, so that its author cannot
// delete it and post it again; staff may remove it.
func deleteAnswer(r *req) (any, error) {
	ctx, id := r.ctx(), r.PathValue("id")
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var qid string
	if err := tx.QueryRow(ctx, `DELETE FROM answers WHERE id=$1 AND NOT is_editorial AND ((author_id=$2 AND status='published') OR $3) RETURNING question_id`,
		id, r.user.ID, r.user.staff()).Scan(&qid); err != nil {
		return nil, err
	}
	for _, sql := range []string{
		`DELETE FROM likes WHERE target_type='answer' AND target_id=$1`,
		`UPDATE reports SET status='dismissed' WHERE target_type='answer' AND target_id=$1 AND status='open'`,
	} {
		if _, err := tx.Exec(ctx, sql, id); err != nil {
			return nil, err
		}
	}
	if _, err := tx.Exec(ctx, recountAnswers, qid); err != nil {
		return nil, err
	}
	return map[string]bool{"ok": true}, tx.Commit(ctx)
}

func toggleLike(r *req) (any, error) {
	var in struct{ Type, ID string }
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	table := map[string]string{"question": "questions", "answer": "answers"}[in.Type]
	if table == "" {
		return nil, bad("Unknown like target.")
	}
	ctx := r.ctx()
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var author *string
	if err := tx.QueryRow(ctx, `SELECT author_id::text FROM `+table+` WHERE id=$1 AND status='published' FOR UPDATE`, in.ID).Scan(&author); err != nil {
		return nil, err
	}
	tag, err := tx.Exec(ctx, `DELETE FROM likes WHERE user_id=$1 AND target_type=$2 AND target_id=$3`, r.user.ID, in.Type, in.ID)
	if err != nil {
		return nil, err
	}
	liked, delta := tag.RowsAffected() == 0, -1
	if liked {
		delta = 1
		if _, err := tx.Exec(ctx, `INSERT INTO likes (user_id, target_type, target_id) VALUES ($1,$2,$3)`, r.user.ID, in.Type, in.ID); err != nil {
			return nil, err
		}
		// Points for a like are paid once per liker, so unliking and liking again earns nothing.
		if author != nil && *author != r.user.ID {
			if _, err := award(ctx, tx, *author, "like", in.ID+":"+r.user.ID, 2); err != nil {
				return nil, err
			}
		}
	}
	var likes int
	if err := tx.QueryRow(ctx, `UPDATE `+table+` SET likes_count=likes_count+$2 WHERE id=$1 RETURNING likes_count`, in.ID, delta).Scan(&likes); err != nil {
		return nil, err
	}
	return map[string]any{"liked": liked, "likes": likes}, tx.Commit(ctx)
}

func toggleBookmark(r *req) (any, error) {
	id := r.PathValue("key")
	tag, err := r.db.Exec(r.ctx(), `DELETE FROM bookmarks WHERE user_id=$1 AND question_id=$2`, r.user.ID, id)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() > 0 {
		return map[string]bool{"bookmarked": false}, nil
	}
	_, err = r.db.Exec(r.ctx(), `INSERT INTO bookmarks (user_id, question_id) SELECT $1, id FROM questions WHERE id=$2 ON CONFLICT DO NOTHING`, r.user.ID, id)
	return map[string]bool{"bookmarked": true}, err
}

func saveNote(r *req) (any, error) {
	var in struct{ Body string }
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	body, text, err := cleanHTML(in.Body, 40_000)
	if err != nil {
		return nil, err
	}
	if text == "" {
		_, err = r.db.Exec(r.ctx(), `DELETE FROM notes WHERE user_id=$1 AND question_id=$2`, r.user.ID, r.PathValue("key"))
	} else {
		_, err = r.db.Exec(r.ctx(), `INSERT INTO notes (user_id, question_id, body_html) SELECT $1, id, $3 FROM questions WHERE id=$2
			ON CONFLICT (user_id, question_id) DO UPDATE SET body_html=$3, updated_at=now()`, r.user.ID, r.PathValue("key"), body)
	}
	return map[string]any{"ok": true, "body": body}, err
}

func createReport(r *req) (any, error) {
	var in struct{ Type, ID, Reason, Details string }
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	switch in.Reason {
	case "spam", "wrong", "duplicate", "offensive", "other":
	default:
		return nil, bad("Choose a reason.")
	}
	if in.Type != "question" && in.Type != "answer" {
		return nil, bad("Unknown report target.")
	}
	if len(in.Details) > 1000 {
		return nil, bad("Keep the details under 1000 characters.")
	}
	_, err := r.db.Exec(r.ctx(), `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
		SELECT $1,$2,$3::uuid,$4,$5 WHERE NOT EXISTS (SELECT 1 FROM reports WHERE reporter_id=$1 AND target_id=$3::uuid AND status='open')
			AND EXISTS (SELECT 1 FROM `+in.Type+`s WHERE id=$3::uuid AND status='published')`,
		r.user.ID, in.Type, in.ID, in.Reason, in.Details)
	return map[string]bool{"ok": true}, err
}

func listReports(r *req) (any, error) {
	if !r.user.staff() {
		return nil, errForbidden
	}
	reports, err := rows[Report](r, `SELECT rp.id::text AS id, rp.target_type AS type, rp.reason, rp.details, q.slug, q.title,
			COALESCE(a.body_html,'') AS answer
		FROM reports rp
		LEFT JOIN answers a ON rp.target_type='answer' AND a.id=rp.target_id
		JOIN questions q ON q.id = COALESCE(a.question_id, rp.target_id)
		WHERE rp.status='open' ORDER BY rp.created_at LIMIT 100`)
	return map[string]any{"reports": reports}, err
}

// resolveReport hides the reported content or dismisses the report.
func resolveReport(r *req) (any, error) {
	if !r.user.staff() {
		return nil, errForbidden
	}
	var in struct{ Action string }
	if err := r.decode(&in); err != nil {
		return nil, err
	}
	if in.Action != "hide" && in.Action != "dismiss" {
		return nil, bad("action must be hide or dismiss.")
	}
	ctx := r.ctx()
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var kind, target string
	status := map[string]string{"hide": "resolved", "dismiss": "dismissed"}[in.Action]
	if err := tx.QueryRow(ctx, `UPDATE reports SET status=$2, resolved_by=$3 WHERE id=$1 AND status='open' RETURNING target_type, target_id::text`,
		r.PathValue("id"), status, r.user.ID).Scan(&kind, &target); err != nil {
		return nil, err
	}
	if in.Action == "hide" {
		table := "questions"
		if kind == "answer" {
			table = "answers"
		}
		var qid string
		column := map[string]string{"questions": "id", "answers": "question_id"}[table]
		err := tx.QueryRow(ctx, `UPDATE `+table+` SET status='hidden' WHERE id=$1 RETURNING `+column+`::text`, target).Scan(&qid)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return nil, err
		}
		if qid != "" {
			if _, err := tx.Exec(ctx, recountAnswers, qid); err != nil {
				return nil, err
			}
		}
		if _, err := tx.Exec(ctx, `UPDATE reports SET status='resolved', resolved_by=$3 WHERE target_type=$1 AND target_id=$2 AND status='open'`,
			kind, target, r.user.ID); err != nil {
			return nil, err
		}
	}
	if _, err := tx.Exec(ctx, `INSERT INTO moderation_log (actor_id, action, target_type, target_id) VALUES ($1,$2,$3,$4)`, r.user.ID, in.Action, kind, target); err != nil {
		return nil, err
	}
	return map[string]bool{"ok": true}, tx.Commit(ctx)
}
