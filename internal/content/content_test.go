package content

import "testing"

func TestBankIsComplete(t *testing.T) {
	tracks, err := Catalog()
	if err != nil {
		t.Fatal(err)
	}
	qs, err := Questions()
	if err != nil {
		t.Fatal(err)
	}
	count := map[string][4]int{}
	slugs := map[string]bool{}
	for _, q := range qs {
		c := count[q.Topic]
		c[q.Level-1]++
		count[q.Topic] = c
		if slugs[q.Slug] {
			t.Errorf("duplicate slug %s", q.Slug)
		}
		slugs[q.Slug] = true
		if _, answer, err := q.HTML(); err != nil || answer == "" {
			t.Errorf("%s: empty answer: %v", q.Slug, err)
		}
	}
	for _, tr := range tracks {
		for _, topic := range tr.Topics {
			for i, n := range count[topic.Slug] {
				if n < 3 {
					t.Errorf("%s has %d %s questions, want at least 3", topic.Slug, n, Levels[i])
				}
			}
		}
	}
	t.Logf("%d questions", len(qs))
}
