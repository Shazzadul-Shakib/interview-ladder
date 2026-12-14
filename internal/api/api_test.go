package api

import (
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestScheduleSpacesReviewsOut(t *testing.T) {
	interval, ease := 0, 2.5
	var got []int
	for range 4 {
		interval, ease, _ = schedule(interval, ease, true)
		got = append(got, interval)
	}
	if got[0] != 1 || got[1] != 3 || got[2] <= 3 || got[3] <= got[2] {
		t.Fatalf("intervals = %v", got)
	}
	interval, lower, wait := schedule(interval, ease, false)
	if interval != 0 || lower >= ease || wait != 10*time.Minute {
		t.Fatalf("a miss gave interval %d, ease %v, wait %v", interval, lower, wait)
	}
}

func TestStreak(t *testing.T) {
	today := dayIn(time.Date(2026, 3, 10, 12, 0, 0, 0, time.UTC), "UTC")
	day := func(back int) *time.Time { d := today.AddDate(0, 0, -back); return &d }
	for name, c := range map[string]struct {
		last       *time.Time
		have, want int
	}{
		"first ever": {nil, 0, 1}, "same day": {day(0), 4, 4}, "next day": {day(1), 4, 5}, "missed a day": {day(2), 4, 1},
	} {
		if got := streak(c.have, c.last, today); got != c.want {
			t.Errorf("%s: got %d, want %d", name, got, c.want)
		}
	}
}

func TestDayFollowsTheUsersZone(t *testing.T) {
	late := time.Date(2026, 3, 10, 20, 0, 0, 0, time.UTC)
	if d := dayIn(late, "Asia/Dhaka"); d.Day() != 11 {
		t.Fatalf("Dhaka day = %v", d)
	}
}

func TestCleanHTMLRemovesScripts(t *testing.T) {
	safe, text, err := cleanHTML(`<p onclick="x()">Hi <a href="javascript:alert(1)">there</a></p><script>bad()</script><img src=x onerror=bad()><pre><code class="language-go">a &lt; b</code></pre>`, 1000)
	if err != nil {
		t.Fatal(err)
	}
	for _, banned := range []string{"script", "onclick", "onerror", "javascript:", "<img"} {
		if strings.Contains(safe, banned) {
			t.Errorf("%q survived: %s", banned, safe)
		}
	}
	if !strings.Contains(safe, `class="language-go"`) || !strings.Contains(text, "a < b") {
		t.Errorf("safe = %s, text = %q", safe, text)
	}
}

func TestRedirectsStayOnSite(t *testing.T) {
	for _, bad := range []string{"", "https://evil.example", "//evil.example", `/\evil.example`} {
		if got := safeNext(bad); got != "/me" {
			t.Errorf("safeNext(%q) = %q", bad, got)
		}
	}
}

func TestCrossSiteWritesAreRefused(t *testing.T) {
	t.Setenv("APP_ORIGIN", "")
	for name, c := range map[string]struct {
		header, value string
		want          bool
	}{
		"same origin": {"Sec-Fetch-Site", "same-origin", true}, "cross site": {"Sec-Fetch-Site", "cross-site", false},
		"matching origin": {"Origin", "http://example.com", true}, "other origin": {"Origin", "http://evil.example", false},
		"no headers": {"Accept", "*/*", false},
	} {
		r := httptest.NewRequest("POST", "http://example.com/api/likes", nil)
		r.Header.Set(c.header, c.value)
		if sameOrigin(r) != c.want {
			t.Errorf("%s: want %v", name, c.want)
		}
	}
}

func TestDevLoginNeedsALocalOrigin(t *testing.T) {
	t.Setenv("DEV_LOGIN", "true")
	for origin, want := range map[string]bool{"": false, "https://ladder.example": false, "http://localhost:3000": true} {
		t.Setenv("APP_ORIGIN", origin)
		if devLoginAllowed() != want {
			t.Errorf("APP_ORIGIN=%q: want %v", origin, want)
		}
	}
}
