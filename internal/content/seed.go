package content

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"
)

const levelGuide = "<p>Basic builds the vocabulary, Mid applies it, Advanced asks for trade-offs and internals, and FAANG matches the bar of big-tech interviews.</p>"

// Seed upserts the catalog and every editorial question. It is safe to run again:
// learners' progress is keyed by question, which keeps its id.
func Seed(ctx context.Context, conn *pgx.Conn) (int, error) {
	tracks, err := Catalog()
	if err != nil {
		return 0, err
	}
	questions, err := Questions()
	if err != nil {
		return 0, err
	}
	tx, err := conn.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	count := map[string]int{}
	for _, q := range questions {
		count[q.Topic]++
	}
	batch := &pgx.Batch{}
	order := 0
	for i, tr := range tracks {
		batch.Queue(`INSERT INTO tracks (slug, title, summary, sort_order) VALUES ($1,$2,$3,$4)
			ON CONFLICT (slug) DO UPDATE SET title=$2, summary=$3, sort_order=$4`, tr.Slug, tr.Title, tr.Summary, i)
		for _, t := range tr.Topics {
			order++
			batch.Queue(`INSERT INTO topics (track_id, slug, title, summary_html, why_it_matters_html, level_guide_html, sort_order, target_count)
				VALUES ((SELECT id FROM tracks WHERE slug=$1),$2,$3,$4,'',$5,$6,$7)
				ON CONFLICT (slug) DO UPDATE SET track_id=EXCLUDED.track_id, title=$3, summary_html=$4, level_guide_html=$5, sort_order=$6, target_count=$7`,
				tr.Slug, t.Slug, t.Title, t.Summary, levelGuide, order, count[t.Slug])
		}
	}
	ids := make([]string, 0, len(questions))
	for _, q := range questions {
		body, answer, err := q.HTML()
		if err != nil {
			return 0, err
		}
		ids = append(ids, q.ContentID)
		batch.Queue(`INSERT INTO questions (content_id, slug, topic_id, level, kind, format, title, body_html, body_text, answer_text, source, status, published_at, answers_count)
			VALUES ($1,$2,(SELECT id FROM topics WHERE slug=$3),$4,$5,'flashcard',$6,$7,$8,$9,'editorial','published',now(),1)
			ON CONFLICT (content_id) DO UPDATE SET topic_id=EXCLUDED.topic_id, level=$4, kind=$5, title=$6, body_html=$7, body_text=$8, answer_text=$9,
				status=CASE WHEN questions.status='archived' THEN 'published' ELSE questions.status END, updated_at=now()`,
			q.ContentID, q.Slug, q.Topic, q.Level, q.Kind, q.Title, body, q.Code, q.Answer)
		batch.Queue(`INSERT INTO answers (question_id, body_html, body_text, is_editorial)
			VALUES ((SELECT id FROM questions WHERE content_id=$1),$2,$3,true)
			ON CONFLICT (question_id) WHERE is_editorial DO UPDATE SET body_html=$2, body_text=$3, updated_at=now()`,
			q.ContentID, answer, q.Answer)
	}
	// Questions removed from the files are archived, never deleted.
	batch.Queue(`UPDATE questions SET status='archived' WHERE source='editorial' AND NOT (content_id = ANY($1))`, ids)
	if err := tx.SendBatch(ctx, batch).Close(); err != nil {
		return 0, fmt.Errorf("seed: %w", err)
	}
	return len(questions), tx.Commit(ctx)
}
