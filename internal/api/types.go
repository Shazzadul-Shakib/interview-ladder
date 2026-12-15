package api

import "time"

// The shapes the API returns. Each row type matches its query's columns by the db
// tag, and src/lib/types.ts mirrors the json names; types_test.go checks that.

type Sample struct {
	Slug  string `json:"slug"`
	Title string `json:"title"`
	Level int    `json:"level"`
}

type Topic struct {
	Track        string     `json:"track" db:"track"`
	TrackTitle   string     `json:"trackTitle" db:"trackTitle"`
	TrackSummary string     `json:"trackSummary" db:"trackSummary"`
	Slug         string     `json:"slug" db:"slug"`
	Title        string     `json:"title" db:"title"`
	Summary      string     `json:"summary" db:"summary"`
	Total        int        `json:"total" db:"total"`
	Basic        int        `json:"basic" db:"basic"`
	Mid          int        `json:"mid" db:"mid"`
	Advanced     int        `json:"advanced" db:"advanced"`
	Faang        int        `json:"faang" db:"faang"`
	Samples      []Sample   `json:"samples" db:"samples"`
	Known        int        `json:"known" db:"known"`
	LastAt       *time.Time `json:"lastAt" db:"lastAt"`
}

type topicKnown struct {
	Slug   string     `db:"slug"`
	Known  int        `db:"known"`
	LastAt *time.Time `db:"lastAt"`
}

type TopicDetail struct {
	Slug       string `json:"slug" db:"slug"`
	Title      string `json:"title" db:"title"`
	Summary    string `json:"summary" db:"summary"`
	LevelGuide string `json:"levelGuide" db:"levelGuide"`
	Track      string `json:"track" db:"track"`
}

type QuestionRow struct {
	ID        string  `json:"id" db:"id"`
	Slug      string  `json:"slug" db:"slug"`
	Title     string  `json:"title" db:"title"`
	Level     int     `json:"level" db:"level"`
	Kind      string  `json:"kind" db:"kind"`
	Source    string  `json:"source" db:"source"`
	Likes     int     `json:"likes" db:"likes"`
	Answers   int     `json:"answers" db:"answers"`
	State     *string `json:"state" db:"state"`
	Topic     string  `json:"topic" db:"topic"`
	TopicSlug string  `json:"topicSlug" db:"topicSlug"`
}

type Question struct {
	ID         string  `json:"id" db:"id"`
	Slug       string  `json:"slug" db:"slug"`
	Title      string  `json:"title" db:"title"`
	Body       string  `json:"body" db:"body"`
	Level      int     `json:"level" db:"level"`
	Kind       string  `json:"kind" db:"kind"`
	Source     string  `json:"source" db:"source"`
	Likes      int     `json:"likes" db:"likes"`
	Topic      string  `json:"topic" db:"topic"`
	TopicSlug  string  `json:"topicSlug" db:"topicSlug"`
	Author     *string `json:"author" db:"author"`
	Mine       bool    `json:"mine" db:"mine"`
	State      *string `json:"state" db:"state"`
	Note       string  `json:"note" db:"note"`
	Liked      bool    `json:"liked" db:"liked"`
	Bookmarked bool    `json:"bookmarked" db:"bookmarked"`
}

type Answer struct {
	ID         string  `json:"id" db:"id"`
	Body       string  `json:"body" db:"body"`
	Editorial  bool    `json:"editorial" db:"editorial"`
	Likes      int     `json:"likes" db:"likes"`
	Author     *string `json:"author" db:"author"`
	AuthorName *string `json:"authorName" db:"authorName"`
	Mine       bool    `json:"mine" db:"mine"`
	Liked      bool    `json:"liked" db:"liked"`
}

type QuestionLink struct {
	Slug  string `json:"slug" db:"slug"`
	Title string `json:"title" db:"title"`
}

type SlugRef struct {
	Slug string `json:"slug" db:"slug"`
}

type Card struct {
	ID     string  `json:"id" db:"id"`
	Slug   string  `json:"slug" db:"slug"`
	Title  string  `json:"title" db:"title"`
	Body   string  `json:"body" db:"body"`
	Level  int     `json:"level" db:"level"`
	Kind   string  `json:"kind" db:"kind"`
	Topic  string  `json:"topic" db:"topic"`
	Answer string  `json:"answer" db:"answer"`
	State  *string `json:"state" db:"state"`
}

type Day struct {
	Day     string `json:"day" db:"day"`
	Actions int    `json:"actions" db:"actions"`
	Points  int    `json:"points" db:"points"`
}

type TopicProgress struct {
	Slug   string     `json:"slug" db:"slug"`
	Title  string     `json:"title" db:"title"`
	Track  string     `json:"track" db:"track"`
	Total  int        `json:"total" db:"total"`
	Known  int        `json:"known" db:"known"`
	Seen   int        `json:"seen" db:"seen"`
	LastAt *time.Time `json:"lastAt" db:"lastAt"`
}

type Friend struct {
	Username    string  `json:"username" db:"username"`
	DisplayName string  `json:"displayName" db:"displayName"`
	AvatarURL   *string `json:"avatarUrl" db:"avatarUrl"`
	Points      int     `json:"points" db:"points"`
	Streak      int     `json:"streak" db:"streak"`
	Known       int     `json:"known" db:"known"`
}

type Ranking struct {
	Rank        int     `json:"rank" db:"rank"`
	Username    string  `json:"username" db:"username"`
	DisplayName string  `json:"displayName" db:"displayName"`
	AvatarURL   *string `json:"avatarUrl" db:"avatarUrl"`
	Points      int     `json:"points" db:"points"`
	Streak      int     `json:"streak" db:"streak"`
	Me          bool    `json:"me" db:"me"`
}

type Bookmark struct {
	Slug  string `json:"slug" db:"slug"`
	Title string `json:"title" db:"title"`
	Level int    `json:"level" db:"level"`
}

type ProfileUser struct {
	Username    string  `json:"username" db:"username"`
	DisplayName string  `json:"displayName" db:"displayName"`
	AvatarURL   *string `json:"avatarUrl" db:"avatarUrl"`
	Bio         string  `json:"bio" db:"bio"`
	Following   bool    `json:"following" db:"following"`
	Followers   int     `json:"followers" db:"followers"`
	Questions   int     `json:"questions" db:"questions"`
	Answers     int     `json:"answers" db:"answers"`
}

// ProfileStats is what others may see of someone's activity.
type ProfileStats struct {
	Points     int        `json:"points" db:"points"`
	Streak     int        `json:"streak" db:"streak"`
	Longest    int        `json:"longest" db:"longest"`
	Known      int        `json:"known" db:"known"`
	Today      int        `json:"today" db:"today"`
	LastActive *time.Time `json:"-" db:"lastActive"`
}

type Report struct {
	ID      string `json:"id" db:"id"`
	Type    string `json:"type" db:"type"`
	Reason  string `json:"reason" db:"reason"`
	Details string `json:"details" db:"details"`
	Slug    string `json:"slug" db:"slug"`
	Title   string `json:"title" db:"title"`
	Answer  string `json:"answer" db:"answer"`
}
