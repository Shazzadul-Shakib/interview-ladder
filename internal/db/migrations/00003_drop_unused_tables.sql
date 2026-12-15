-- Tables for features that were never built. No code reads or writes them.

-- +goose Up
-- Stop rather than delete anything if one of them turns out to hold rows.
-- +goose StatementBegin
DO $$
DECLARE
    name text;
    used boolean;
BEGIN
    FOREACH name IN ARRAY ARRAY['question_options','question_tags','tags','badges','daily_challenges',
        'plan_enrollments','study_plans','mock_sessions','notifications'] LOOP
        EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I)', name) INTO used;
        IF used THEN
            RAISE EXCEPTION 'table % is not empty; not dropping it', name;
        END IF;
    END LOOP;
END $$;
-- +goose StatementEnd
DROP TABLE question_options, question_tags, tags, badges, daily_challenges, plan_enrollments, study_plans,
    mock_sessions, notifications;

-- +goose Down
SELECT 1; -- the tables were empty; 00001 holds their definitions
