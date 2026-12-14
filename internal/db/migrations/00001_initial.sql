-- +goose Up
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Accounts
CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username citext UNIQUE, -- null until onboarding and after deletion
    display_name text NOT NULL,
    email citext UNIQUE, -- null after deletion
    avatar_url text,
    bio text NOT NULL DEFAULT '',
    timezone text NOT NULL DEFAULT 'UTC',
    timezone_changed_at timestamptz,
    role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','moderator','admin')),
    reputation int NOT NULL DEFAULT 0,
    daily_goal int NOT NULL DEFAULT 10 CHECK (daily_goal > 0),
    target_role text CHECK (target_role IN ('frontend','backend','fullstack')),
    experience text CHECK (experience IN ('new','student','junior','mid','senior')),
    profile_public boolean NOT NULL DEFAULT true,
    show_on_leaderboard boolean NOT NULL DEFAULT true,
    banned_at timestamptz,
    deleted_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE oauth_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    provider text NOT NULL CHECK (provider IN ('google','github')),
    provider_user_id text NOT NULL,
    email citext NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider, provider_user_id)
);
CREATE INDEX ON oauth_accounts (user_id);
CREATE TABLE sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    user_agent text,
    ip inet
);
CREATE INDEX ON sessions (user_id);

-- Catalog and content
CREATE TABLE tracks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    summary text NOT NULL,
    sort_order int NOT NULL
);
CREATE TABLE topics (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id uuid NOT NULL REFERENCES tracks,
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    summary_html text NOT NULL,
    why_it_matters_html text NOT NULL,
    level_guide_html text NOT NULL,
    sort_order int NOT NULL,
    prerequisites text[] NOT NULL DEFAULT '{}',
    target_count int NOT NULL DEFAULT 0
);
CREATE INDEX ON topics (track_id);
CREATE TABLE questions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    content_id text UNIQUE, -- stable YAML id; null for community questions
    slug text NOT NULL UNIQUE,
    topic_id uuid NOT NULL REFERENCES topics,
    level smallint NOT NULL CHECK (level BETWEEN 1 AND 5),
    kind text NOT NULL CHECK (kind IN ('concept','scenario','debugging','output','coding','design','behavioral')),
    format text NOT NULL CHECK (format IN ('flashcard','mcq')),
    title text NOT NULL,
    body_html text NOT NULL DEFAULT '',
    body_text text NOT NULL DEFAULT '',
    answer_text text NOT NULL DEFAULT '', -- copy of the editorial answer, for search
    hints jsonb NOT NULL DEFAULT '[]',
    source text NOT NULL CHECK (source IN ('editorial','community')),
    author_id uuid REFERENCES users,
    status text NOT NULL CHECK (status IN ('pending','published','rejected','hidden','archived')),
    reject_reason text,
    likes_count int NOT NULL DEFAULT 0,
    answers_count int NOT NULL DEFAULT 0,
    merged_into_id uuid REFERENCES questions,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    search tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', title), 'A') ||
        setweight(to_tsvector('english', body_text), 'B') ||
        setweight(to_tsvector('english', answer_text), 'C')
    ) STORED
);
CREATE INDEX ON questions (topic_id, level, status);
CREATE INDEX ON questions (author_id);
CREATE INDEX ON questions (merged_into_id);
CREATE INDEX ON questions USING gin (search);
CREATE INDEX ON questions USING gin (title gin_trgm_ops);
CREATE TABLE question_options (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id uuid NOT NULL REFERENCES questions ON DELETE CASCADE,
    sort_order int NOT NULL,
    text_html text NOT NULL,
    is_correct boolean NOT NULL,
    explanation_html text NOT NULL,
    UNIQUE (question_id, sort_order)
);
CREATE TABLE answers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id uuid NOT NULL REFERENCES questions,
    author_id uuid REFERENCES users,
    body_html text NOT NULL,
    body_text text NOT NULL,
    is_editorial boolean NOT NULL DEFAULT false,
    status text NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden')),
    likes_count int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    edited_at timestamptz
);
CREATE INDEX ON answers (question_id);
CREATE INDEX ON answers (author_id);
CREATE UNIQUE INDEX answers_one_editorial ON answers (question_id) WHERE is_editorial;
CREATE UNIQUE INDEX answers_one_per_user ON answers (question_id, author_id) WHERE NOT is_editorial;
CREATE TABLE tags (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    name text NOT NULL
);
CREATE TABLE question_tags (
    question_id uuid NOT NULL REFERENCES questions ON DELETE CASCADE,
    tag_id uuid NOT NULL REFERENCES tags ON DELETE CASCADE,
    PRIMARY KEY (question_id, tag_id)
);
CREATE INDEX ON question_tags (tag_id);

-- Learner data
CREATE TABLE likes (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    target_type text NOT NULL CHECK (target_type IN ('question','answer')),
    target_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, target_type, target_id)
);
CREATE TABLE bookmarks (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    question_id uuid NOT NULL REFERENCES questions,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, question_id)
);
CREATE INDEX ON bookmarks (question_id);
CREATE TABLE notes (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    question_id uuid NOT NULL REFERENCES questions,
    body_html text NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, question_id)
);
CREATE INDEX ON notes (question_id);
CREATE TABLE follows (
    follower_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    followee_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, followee_id),
    CHECK (follower_id <> followee_id)
);
CREATE INDEX ON follows (followee_id);
CREATE TABLE progress (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    question_id uuid NOT NULL REFERENCES questions,
    state text NOT NULL CHECK (state IN ('learning','known')),
    times_seen int NOT NULL DEFAULT 0,
    times_known int NOT NULL DEFAULT 0,
    ease real NOT NULL DEFAULT 2.5,
    interval_days int NOT NULL DEFAULT 0,
    due_at timestamptz,
    last_result text,
    revealed_at timestamptz,
    first_known_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, question_id)
);
CREATE INDEX ON progress (user_id, due_at);
CREATE INDEX ON progress (question_id);
CREATE TABLE review_log (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    question_id uuid NOT NULL REFERENCES questions,
    result text NOT NULL CHECK (result IN ('got','again','correct','wrong')),
    mode text NOT NULL CHECK (mode IN ('study','flashcards','quiz','review','mock','daily')),
    ms_to_answer int,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON review_log (user_id, created_at);
CREATE INDEX ON review_log (question_id);

-- Points and streaks
CREATE TABLE point_events (
    id bigserial PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    kind text NOT NULL,
    ref text NOT NULL,
    points int NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, kind, ref)
);
CREATE INDEX ON point_events (created_at, user_id) INCLUDE (points);
CREATE TABLE daily_activity (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    day date NOT NULL,
    actions int NOT NULL DEFAULT 0,
    points int NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);
CREATE TABLE user_stats (
    user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    points_total int NOT NULL DEFAULT 0,
    streak_current int NOT NULL DEFAULT 0,
    streak_longest int NOT NULL DEFAULT 0,
    streak_started_on date,
    last_active_day date,
    known_count int NOT NULL DEFAULT 0,
    contributions_count int NOT NULL DEFAULT 0,
    likes_received int NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE badges (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    badge text NOT NULL,
    awarded_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, badge)
);

-- Community operations
CREATE TABLE daily_challenges (
    day date PRIMARY KEY,
    question_id uuid NOT NULL REFERENCES questions
);
CREATE INDEX ON daily_challenges (question_id);
CREATE TABLE study_plans (
    slug text PRIMARY KEY,
    title text NOT NULL,
    definition jsonb NOT NULL
);
CREATE TABLE plan_enrollments (
    user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE, -- one plan at a time
    plan_slug text NOT NULL REFERENCES study_plans,
    started_on date NOT NULL,
    target_date date NOT NULL
);
CREATE INDEX ON plan_enrollments (plan_slug);
CREATE TABLE mock_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    role text NOT NULL,
    seniority text NOT NULL,
    question_ids uuid[] NOT NULL,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    results jsonb
);
CREATE INDEX ON mock_sessions (user_id);
CREATE TABLE reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    target_type text NOT NULL CHECK (target_type IN ('question','answer')),
    target_id uuid NOT NULL,
    reason text NOT NULL CHECK (reason IN ('spam','wrong','duplicate','offensive','other')),
    details text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
    resolved_by uuid REFERENCES users,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON reports (reporter_id);
CREATE INDEX ON reports (resolved_by);
CREATE INDEX ON reports (target_type, target_id, status);
CREATE TABLE notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    kind text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}',
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON notifications (user_id, created_at);
CREATE TABLE moderation_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id uuid NOT NULL REFERENCES users,
    action text NOT NULL,
    target_type text NOT NULL,
    target_id uuid NOT NULL,
    note text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON moderation_log (actor_id);

-- +goose Down
DROP TABLE moderation_log, notifications, reports, mock_sessions, plan_enrollments, study_plans,
    daily_challenges, badges, user_stats, daily_activity, point_events, review_log, progress,
    follows, notes, bookmarks, likes, question_tags, tags, answers, question_options, questions,
    topics, tracks, sessions, oauth_accounts, users CASCADE;
