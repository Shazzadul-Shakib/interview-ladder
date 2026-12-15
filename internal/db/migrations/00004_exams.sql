-- Custom mock interviews and the badges they earn.

-- +goose Up
CREATE TABLE exams (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    title text NOT NULL,
    preset text CHECK (preset IN ('frontend','backend','fullstack')),
    topics text[] NOT NULL,
    levels int[] NOT NULL,
    minutes int NOT NULL CHECK (minutes BETWEEN 0 AND 180), -- 0 means untimed
    total int NOT NULL CHECK (total > 0),
    got int NOT NULL DEFAULT 0,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','finished')),
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    seconds int
);
CREATE INDEX ON exams (user_id, started_at DESC);

CREATE TABLE exam_items (
    exam_id uuid NOT NULL REFERENCES exams ON DELETE CASCADE,
    position int NOT NULL,
    question_id uuid NOT NULL REFERENCES questions ON DELETE CASCADE,
    result text CHECK (result IN ('got','again','skipped')), -- null until answered
    PRIMARY KEY (exam_id, position)
);

CREATE TABLE user_badges (
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    badge text NOT NULL,
    exam_id uuid REFERENCES exams ON DELETE SET NULL,
    earned_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, badge)
);

-- +goose Down
DROP TABLE user_badges, exam_items, exams;
