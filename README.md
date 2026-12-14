# Interview Ladder

A free interview-practice platform for software engineers: questions by topic at four levels
(Basic, Mid, Advanced, FAANG) with model answers, spaced review, streaks, a leaderboard and
community contributions. One Next.js project; the API is written in Go.

> Go route handlers are **experimental** in Next.js 16.5.

## Run it

Needs Node 22+, Go 1.26+ and Docker.

```sh
npm install
cp .env.example .env
npm run db:up     # local Postgres
npm run migrate   # schema and question bank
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
| `internal/content/data/` | The question bank, one or more `.qa` files per topic |
| `internal/content/topics.txt` | Tracks and topics |
| `internal/db/migrations/` | Database schema |

## Add questions in bulk

Append to a file named `<topic>.<anything>.qa`, then run `npm run migrate`:

```
? 2 concept What is a closure?
A function together with the variables it captured.
```

The number is the level (1 Basic, 2 Mid, 3 Advanced, 4 FAANG). Editing a title creates a new
question and archives the old one.

## Check

```sh
go test ./internal/... && npm run typecheck && npm run lint && npm run build
```
