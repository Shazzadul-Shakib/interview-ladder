package api

import (
	"os"
	"reflect"
	"regexp"
	"slices"
	"strings"
	"testing"
)

// The front end declares the response shapes by hand, so a renamed field would
// otherwise only show up as a blank space on a page.
func TestTypesMatchTheFrontEnd(t *testing.T) {
	raw, err := os.ReadFile("../../src/lib/types.ts")
	if err != nil {
		t.Fatal(err)
	}
	src := string(raw)
	for name, shape := range map[string]any{
		"User": User{}, "Stats": userStats{}, "Topic": Topic{}, "TopicDetail": TopicDetail{}, "QuestionRow": QuestionRow{},
		"Question": Question{}, "Answer": Answer{}, "QuestionLink": QuestionLink{}, "Card": Card{}, "Day": Day{}, "ExamSummary": ExamSummary{}, "ExamCard": ExamCard{}, "Badge": Badge{},
		"TopicProgress": TopicProgress{}, "Friend": Friend{}, "Ranking": Ranking{}, "Bookmark": Bookmark{},
		"ProfileUser": ProfileUser{}, "ProfileStats": ProfileStats{}, "Report": Report{},
	} {
		block := regexp.MustCompile(`(?s)export type ` + name + ` = \{(.*?)\n\};`).FindStringSubmatch(src)
		if block == nil {
			t.Errorf("types.ts has no type %s", name)
			continue
		}
		// Drop nested object types, so their fields are not counted.
		body := regexp.MustCompile(`\{[^{}]*\}`).ReplaceAllString(block[1], "")
		var declared, sent []string
		for _, m := range regexp.MustCompile(`(\w+)\??:`).FindAllStringSubmatch(body, -1) {
			declared = append(declared, m[1])
		}
		kind := reflect.TypeOf(shape)
		for i := range kind.NumField() {
			field := kind.Field(i)
			if tag, _, _ := strings.Cut(field.Tag.Get("json"), ","); field.IsExported() && tag != "-" {
				sent = append(sent, tag)
			}
		}
		slices.Sort(declared)
		slices.Sort(sent)
		if !slices.Equal(declared, sent) {
			t.Errorf("%s: types.ts has %v, the API sends %v", name, declared, sent)
		}
	}
}
