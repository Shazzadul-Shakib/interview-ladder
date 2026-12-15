package api

import "testing"

func TestAnInterviewIsSavedFinishedAndEarnsBadges(t *testing.T) {
	u := newUser(t, "user")
	sql(t, `INSERT INTO tracks (slug, title, summary, sort_order) VALUES ('test','Test','',0)
		ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id::text`)
	sql(t, `INSERT INTO topics (track_id, slug, title, summary_html, why_it_matters_html, level_guide_html, sort_order)
		VALUES ((SELECT id FROM tracks WHERE slug='test'),'exam-topic','Exam topic','','','',0)
		ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id::text`)
	for i := range 12 {
		sql(t, `INSERT INTO questions (slug, topic_id, level, kind, format, title, source, status)
			VALUES ($1,(SELECT id FROM topics WHERE slug='exam-topic'),2,'concept','flashcard',$2,'editorial','published') RETURNING id::text`,
			"exam-q-"+randomToken()[:10]+string(rune('a'+i)), "Exam question "+randomToken()[:10])
	}

	if status, _ := u.call("POST", "/api/exams", map[string]any{"topics": []string{"exam-topic"}, "count": 2}); status != 400 {
		t.Errorf("too few questions gave %d", status)
	}
	if status, _ := u.call("POST", "/api/exams", map[string]any{"topics": []string{"nothing-here"}, "count": 10}); status != 400 {
		t.Errorf("an empty set gave %d", status)
	}
	if status, _ := u.call("POST", "/api/exams", map[string]any{"preset": "wizard", "count": 10}); status != 400 {
		t.Errorf("an unknown role gave %d", status)
	}

	made := u.ok("POST", "/api/exams", map[string]any{"topics": []string{"exam-topic"}, "levels": []int{2}, "count": 10, "minutes": 20})
	id := made["id"].(string)
	got := u.ok("GET", "/api/exams/"+id, nil)
	cards := got["cards"].([]any)
	if len(cards) != 10 {
		t.Fatalf("%d cards", len(cards))
	}
	for _, c := range cards {
		u.ok("POST", "/api/exams/"+id+"/answer", map[string]any{"questionId": c.(map[string]any)["id"], "result": "got"})
	}
	// Someone else cannot read or change it.
	other := newUser(t, "user")
	if status, _ := other.call("GET", "/api/exams/"+id, nil); status != 404 {
		t.Errorf("another user read it: %d", status)
	}
	if status, _ := other.call("POST", "/api/exams/"+id+"/finish", nil); status != 404 {
		t.Errorf("another user finished it: %d", status)
	}

	done := u.ok("POST", "/api/exams/"+id+"/finish", nil)
	keys := map[string]bool{}
	for _, b := range done["badges"].([]any) {
		keys[b.(map[string]any)["key"].(string)] = true
	}
	for _, want := range []string{"first-interview", "topic:exam-topic", "perfect", "speed"} {
		if !keys[want] {
			t.Errorf("missing badge %s in %v", want, keys)
		}
	}
	if n := sql(t, `SELECT got||'/'||total||' '||status FROM exams WHERE id=$1`, id); n != "10/10 finished" {
		t.Errorf("exam row = %s", n)
	}
	// Finishing again, or answering afterwards, changes nothing.
	again := u.ok("POST", "/api/exams/"+id+"/finish", nil)
	if len(again["badges"].([]any)) != 0 {
		t.Errorf("second finish awarded %v", again["badges"])
	}
	if status, _ := u.call("POST", "/api/exams/"+id+"/answer", map[string]any{"questionId": cards[0].(map[string]any)["id"], "result": "again"}); status != 400 {
		t.Errorf("answer after finish gave %d", status)
	}
	if n := sql(t, `SELECT count(*)::text FROM user_badges WHERE user_id=$1`, u.id); n != "4" {
		t.Errorf("%s badges stored", n)
	}
	profile := u.ok("GET", "/api/dashboard", nil)
	if len(profile["badges"].([]any)) != 4 {
		t.Errorf("dashboard badges = %v", profile["badges"])
	}
	list := u.ok("GET", "/api/exams", nil)
	if len(list["exams"].([]any)) != 1 {
		t.Errorf("history = %v", list["exams"])
	}
}

func TestBadgeRules(t *testing.T) {
	role := "backend"
	cases := []struct {
		name  string
		exam  ExamSummary
		got   int
		secs  int
		wants []string
	}{
		{"too short", ExamSummary{Total: 4, Topics: []string{"a", "b"}}, 4, 10, nil},
		{"small", ExamSummary{Total: 5, Topics: []string{"a", "b"}}, 1, 10, []string{"first-interview"}},
		{"role passed", ExamSummary{Total: 10, Preset: &role, Topics: []string{"a", "b"}}, 7, 10, []string{"first-interview", "role:backend"}},
		{"role failed", ExamSummary{Total: 10, Preset: &role, Topics: []string{"a", "b"}}, 6, 10, []string{"first-interview"}},
		{"faang", ExamSummary{Total: 10, Levels: []int32{4}, Topics: []string{"a", "b"}}, 7, 10, []string{"first-interview", "faang-bar"}},
		{"speed needs a limit", ExamSummary{Total: 10, Topics: []string{"a", "b"}}, 7, 1, []string{"first-interview"}},
		{"speed", ExamSummary{Total: 10, Minutes: 10, Topics: []string{"a", "b"}}, 7, 300, []string{"first-interview", "speed"}},
		{"too slow", ExamSummary{Total: 10, Minutes: 10, Topics: []string{"a", "b"}}, 7, 301, []string{"first-interview"}},
	}
	for _, c := range cases {
		got := earned(c.exam, c.got, c.secs)
		if len(got) != len(c.wants) {
			t.Errorf("%s: %v, want %v", c.name, got, c.wants)
			continue
		}
		for i := range got {
			if got[i] != c.wants[i] {
				t.Errorf("%s: %v, want %v", c.name, got, c.wants)
			}
		}
	}
}
