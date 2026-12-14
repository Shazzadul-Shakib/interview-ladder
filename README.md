# Interview Ladder

A free interview-practice platform for software engineers: questions by topic at four levels
(Basic, Mid, Advanced, FAANG) with model answers, spaced review, streaks, a leaderboard and
community contributions. One Next.js project; the API is written in Go.

> Go route handlers are **experimental** in Next.js 16.5.

## Run it

Needs Node 22.18+, Go 1.26+ and a Postgres database (for example, a Neon development branch).

```sh
npm install
cp .env.example .env
# set DATABASE_URL in .env to your database
npm run migrate   # schema, topics and any questions in the .qa files
npm run dev       # http://localhost:3000
```

Sign in locally with any name (`DEV_LOGIN=true`).

## Go live

1. Create a Neon database. Put the pooled string in `DATABASE_URL` and the direct one in
   `DATABASE_URL_UNPOOLED`. If the driver rejects `channel_binding`, remove that parameter.
2. Run `npm run migrate`.
3. Set `APP_ORIGIN` to the public `https://` address and remove `DEV_LOGIN`.
4. Create Google and GitHub OAuth apps and set the four client variables.
5. Set `ADMIN_EMAILS` to your own address before your first sign-in.
6. `npm run build && npm start` on a host with Go installed at build time.

## Layout

| Path | What it holds |
|---|---|
| `src/app/` | Pages |
| `src/app/api/[...path]/route.go` | Hands every `/api` request to the Go router |
| `internal/api/` | The API; endpoints are listed in `router.go` |
| `internal/content/data/` | `.qa` files with questions to add or update |
| `internal/content/topics.txt` | Tracks and topics |
| `internal/db/migrations/` | Database schema |

## Add questions in bulk

Append to a file named `<topic>.<anything>.qa`, then run `npm run migrate`:

```
? 2 concept What is a closure?
A function together with the variables it captured.
```

The number is the level (1 Basic, 2 Mid, 3 Advanced, 4 FAANG).

The database holds the question bank. Once a migration has succeeded you can delete the `.qa`
file; keep `data/.gitkeep`. Migrating never removes questions. A question with the same topic and
title as an existing one updates it, and a changed title adds a second question. A new, empty
database gets only the questions that are in the files, so restore those from a backup:

```sh
pg_dump "$DATABASE_URL_UNPOOLED" > backup.sql
```

## Check

```sh
go test ./internal/... && npm run typecheck && npm run lint && npm run build
```
