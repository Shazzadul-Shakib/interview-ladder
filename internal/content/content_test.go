package content

import "testing"

func TestBankIsValid(t *testing.T) {
	qs, err := Questions()
	if err != nil {
		t.Fatal(err)
	}
	slugs := map[string]bool{}
	for _, q := range qs {
		if slugs[q.Slug] {
			t.Errorf("duplicate slug %s", q.Slug)
		}
		slugs[q.Slug] = true
		if _, answer, err := q.HTML(); err != nil || answer == "" {
			t.Errorf("%s: empty answer: %v", q.Slug, err)
		}
	}
	t.Logf("%d questions", len(qs))
}
