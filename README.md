# Interview Ladder

A free interview-practice platform for software engineers. One Next.js project; the API is
written in Go as `route.go` files.

> Go route handlers are **experimental** in Next.js 16.5.

## Run it

Needs Node 22+, Go 1.26+ and Docker.

```sh
npm install
cp .env.example .env
npm run db:up     # local Postgres
npm run migrate
npm run dev       # http://localhost:3000, or the next free port
```

## Layout

| Path | What it holds |
|---|---|
| `src/app/**/page.tsx` | Pages |
| `src/app/api/**/route.go` | API endpoints in Go |
| `internal/` | Go packages shared by the endpoints |
| `internal/db/migrations/` | Database schema |
| `cmd/migrate/` | Migration command |

## Using Neon

Put the pooled string in `DATABASE_URL` and the direct one in `DATABASE_URL_UNPOOLED`, then
run `npm run migrate`. If the driver rejects `channel_binding`, remove that parameter.

## Status

Works: the app shell (light, dark, phone and desktop), the database schema, `/healthz` and
`/readyz`.

Not built yet: everything else, starting with sign-in (milestone 2).
