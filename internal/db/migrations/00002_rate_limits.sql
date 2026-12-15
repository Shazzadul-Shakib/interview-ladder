-- +goose Up
CREATE TABLE rate_limits (
    key text NOT NULL,
    minute timestamptz NOT NULL,
    count int NOT NULL,
    PRIMARY KEY (key, minute)
);
CREATE INDEX ON rate_limits (minute);
CREATE INDEX ON sessions (expires_at);

-- +goose Down
DROP TABLE rate_limits;
DROP INDEX sessions_expires_at_idx;
