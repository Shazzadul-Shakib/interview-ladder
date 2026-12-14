// Package content holds the editorial question bank and loads it into the database.
//
// New or changed questions go in data/<topic>.<anything>.qa; once migrated, the
// database keeps them and the file may be deleted. A question starts with
// "? <level 1-4> <kind> <title>"; lines starting "> " are the question's code
// sample and every other line is the model answer in Markdown.
package content

import (
	"bytes"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"fmt"
	"io/fs"
	"regexp"
	"strconv"
	"strings"

	"github.com/yuin/goldmark"
)

//go:embed all:data topics.txt
var files embed.FS

// Levels are the names of question levels 1-4.
var Levels = []string{"Basic", "Mid", "Advanced", "FAANG"}

var kinds = map[string]bool{"concept": true, "scenario": true, "debugging": true, "output": true, "coding": true, "design": true, "behavioral": true}

type Track struct {
	Slug, Title, Summary string
	Topics               []Topic
}

type Topic struct {
	Slug, Title, Summary string
}

type Question struct {
	ContentID, Slug, Topic, Kind, Title string
	Level                               int
	Code, Answer                        string // code sample and Markdown answer
}

// HTML renders the question's code sample and the model answer.
func (q Question) HTML() (body, answer string, err error) {
	if q.Code != "" {
		if body, err = Markdown("```\n" + q.Code + "\n```"); err != nil {
			return
		}
	}
	answer, err = Markdown(q.Answer)
	return
}

// Markdown renders trusted editorial Markdown. Raw HTML in the source is dropped.
func Markdown(src string) (string, error) {
	var buf bytes.Buffer
	err := goldmark.Convert([]byte(src), &buf)
	return buf.String(), err
}

// Catalog parses the tracks and topics.
func Catalog() ([]Track, error) {
	raw, err := files.ReadFile("topics.txt")
	if err != nil {
		return nil, err
	}
	var tracks []Track
	for _, line := range strings.Split(string(raw), "\n") {
		if strings.TrimSpace(line) == "" || strings.HasPrefix(line, "#") {
			continue
		}
		p := strings.SplitN(strings.TrimSpace(line), "|", 3)
		if len(p) != 3 {
			return nil, fmt.Errorf("topics.txt: bad line %q", line)
		}
		if strings.HasPrefix(line, " ") {
			if len(tracks) == 0 {
				return nil, fmt.Errorf("topics.txt: topic before track: %q", line)
			}
			t := &tracks[len(tracks)-1]
			t.Topics = append(t.Topics, Topic{p[0], p[1], p[2]})
		} else {
			tracks = append(tracks, Track{Slug: p[0], Title: p[1], Summary: p[2]})
		}
	}
	return tracks, nil
}

var (
	header = regexp.MustCompile(`^\? ([1-4]) (\w+) (.+)$`)
	nonURL = regexp.MustCompile(`[^a-z0-9]+`)
)

// Slugify turns a title into a URL slug of at most 70 characters.
func Slugify(s string) string {
	s = strings.Trim(nonURL.ReplaceAllString(strings.ToLower(s), "-"), "-")
	if len(s) > 70 {
		s = strings.Trim(s[:70], "-")
	}
	return s
}

// Questions parses every .qa file and rejects unknown topics and duplicates.
func Questions() ([]Question, error) {
	tracks, err := Catalog()
	if err != nil {
		return nil, err
	}
	topics := map[string]bool{}
	for _, tr := range tracks {
		for _, t := range tr.Topics {
			topics[t.Slug] = true
		}
	}
	names, err := fs.Glob(files, "data/*.qa")
	if err != nil {
		return nil, err
	}
	var out []Question
	seen := map[string]string{}
	for _, name := range names {
		topic, _, _ := strings.Cut(strings.TrimPrefix(name, "data/"), ".")
		if !topics[topic] {
			return nil, fmt.Errorf("%s: unknown topic %q", name, topic)
		}
		raw, err := files.ReadFile(name)
		if err != nil {
			return nil, err
		}
		qs, err := parse(topic, string(raw))
		if err != nil {
			return nil, fmt.Errorf("%s: %w", name, err)
		}
		for _, q := range qs {
			if where, dup := seen[q.ContentID]; dup {
				return nil, fmt.Errorf("%s: duplicate question %q (also in %s)", name, q.Title, where)
			}
			seen[q.ContentID] = name
			out = append(out, q)
		}
	}
	return out, nil
}

func parse(topic, src string) ([]Question, error) {
	var out []Question
	var code, answer []string
	flush := func() error {
		if len(out) == 0 {
			return nil
		}
		q := &out[len(out)-1]
		q.Code = strings.Join(code, "\n")
		q.Answer = strings.TrimSpace(strings.Join(answer, "\n"))
		code, answer = nil, nil
		if q.Answer == "" {
			return fmt.Errorf("no answer for %q", q.Title)
		}
		return nil
	}
	fenced := false
	for i, line := range strings.Split(src, "\n") {
		if !fenced && strings.HasPrefix(line, "? ") {
			m := header.FindStringSubmatch(line)
			if m == nil || !kinds[m[2]] {
				return nil, fmt.Errorf("line %d: bad question header", i+1)
			}
			if err := flush(); err != nil {
				return nil, err
			}
			level, _ := strconv.Atoi(m[1])
			sum := sha256.Sum256([]byte(topic + "\x00" + m[3]))
			id := hex.EncodeToString(sum[:6])
			out = append(out, Question{
				ContentID: topic + "-" + id, Slug: Slugify(strings.ReplaceAll(m[3], "`", "")) + "-" + id[:6],
				Topic: topic, Level: level, Kind: m[2], Title: m[3],
			})
			continue
		}
		if len(out) == 0 {
			if strings.TrimSpace(line) != "" {
				return nil, fmt.Errorf("line %d: text before the first question", i+1)
			}
			continue
		}
		if !fenced && strings.HasPrefix(line, "> ") {
			code = append(code, line[2:])
			continue
		}
		if strings.HasPrefix(line, "```") {
			fenced = !fenced
		}
		// A list or fence directly after a paragraph is still its own block in Markdown.
		answer = append(answer, line)
	}
	if fenced {
		return nil, fmt.Errorf("unclosed code fence")
	}
	return out, flush()
}
