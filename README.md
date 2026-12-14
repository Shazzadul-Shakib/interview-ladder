# Interview Ladder

Free interview practice for software engineers: questions with model answers, from your first
day to the big-tech bar.

**Live:** https://interview-ladder.vercel.app

## Features

- **38 topics in 8 tracks**, each question marked Basic, Mid, Advanced or FAANG.
- **Model answers**, free to read without an account.
- **Spaced review:** mark a question and it comes back on a schedule.
- **Practice sessions** as flashcards or timed mock rounds, with keyboard shortcuts.
- **Progress:** streaks, a daily goal, an activity calendar and a leaderboard.
- **Community:** add questions and answers, like, save, follow people and keep private notes.
- **Moderation** of reported content for moderators and admins.

## Stack

| Layer | Used |
|---|---|
| Pages | Next.js 16.5 (App Router), React 19, Tailwind CSS 4, Tiptap editor |
| API | Go, served as a Next.js route handler |
| Database | PostgreSQL (Neon in production), `pgx`, `goose` migrations |
| Sign-in | Google and GitHub OAuth |

> Go route handlers (`experimental.goRoutes`) are **experimental** in Next.js 16.5 and require
> Turbopack.

## Getting started

You need:

- Node.js 22.18 or newer
- Go 1.26 or newer
- A PostgreSQL database, such as a Neon development branch

```sh
npm install
cp .env.example .env
```

Set `DATABASE_URL` in `.env`, then:

```sh
npm run migrate   # creates the tables, tracks and topics
npm run dev       # http://localhost:3000
```

With `DEV_LOGIN=true` you can sign in locally with any name.

**A new database has topics but no questions.** The question bank lives in the database, not in
this repository. Restore it from a backup (see [Backups](#backups)), or
[add your own](#adding-questions).

## Environment variables

| Variable | Needed | Purpose |
|---|---|---|
| `DATABASE_URL` | Always | Connection string. On Neon, the pooled one (host contains `-pooler`). |
| `DATABASE_URL_UNPOOLED` | Optional | Direct connection, used by migrations when set. |
| `APP_ORIGIN` | Production | Public address, such as `https://example.com`. Used for sign-in, canonical links and the sitemap. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | For Google sign-in | OAuth app credentials. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | For GitHub sign-in | OAuth app credentials. |
| `ADMIN_EMAILS` | Optional | Comma-separated emails that become admins at first sign-in. |
| `DEV_LOGIN` | Local only | Name-only sign-in. Works only when `APP_ORIGIN` is localhost. |
| `INTERNAL_ORIGIN` | Depends on host | Where pages call the API. Defaults to `http://127.0.0.1:$PORT`; set it where that does not reach the app, as on serverless hosts. |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serves the production build |
| `npm run migrate` | Applies database migrations and loads any `.qa` files |
| `npm run typecheck` | Type check |
| `npm run lint` | ESLint |
| `go test ./internal/...` | Go tests |

`npm run migrate` changes whichever database `.env` points at. It does not run during the build.

## Adding questions

1. Create `internal/content/data/<topic>.<anything>.qa`, for example `javascript.extra.qa`.
   Topic names are listed in [`topics.txt`](internal/content/topics.txt).

   ```
   ? 2 concept What is a closure?
   A function together with the variables it captured.
   ```

2. Run `npm run migrate`.
3. Check the questions on the site, then delete the file. Keep `data/.gitkeep`, which the Go
   build needs.

**Header:** `? <level> <kind> <title>`

- **Level:** `1` Basic, `2` Mid, `3` Advanced, `4` FAANG.
- **Kind:** `concept`, `scenario`, `debugging`, `output`, `coding`, `design` or `behavioral`.
- **Body:** the answer in Markdown. Lines starting with `> ` are the question's code sample.

Migrating adds and updates, and never removes. The same topic and title updates the existing
question; a changed title creates a second one.

## Backups

The database is the only full copy of the question bank and of user data, so back it up
regularly. `pg_dump` does not read `.env`, so pass the direct connection string:

```sh
pg_dump "<direct connection string>" > ../ladder-backup.sql
```

The file contains user data. Keep it out of the repository.

## Deploying

1. Create the database and set the environment variables on your host. Leave `DEV_LOGIN` unset.
2. Set `APP_ORIGIN` before building, because `robots.txt` is generated at build time.
3. Create the OAuth apps with these callback addresses:
   - `$APP_ORIGIN/api/auth/google/callback`
   - `$APP_ORIGIN/api/auth/github/callback`
4. Run `npm run migrate` against the production database.
5. Deploy. To host it yourself, run `npm run build && npm start`; the build needs Go installed.

If the database driver rejects `channel_binding`, remove that parameter from the connection
string.

## Project layout

| Path | What it holds |
|---|---|
| `src/app/` | Pages, icons, sitemap and share image |
| `src/app/api/[...path]/route.go` | Passes every `/api` request to the Go router |
| `src/components/`, `src/lib/` | Shared UI and server helpers |
| `src/proxy.ts` | Content Security Policy |
| `internal/api/` | The API; endpoints are listed in `router.go` |
| `internal/content/` | Topics and the `.qa` loader |
| `internal/db/migrations/` | Database schema |
| `cmd/migrate/`, `scripts/` | The migration command |

More background: [design decisions](docs/DECISIONS.md) and [visual design](DESIGN.md).
