# Interview Ladder

Free interview practice for software engineers: questions with model answers, from your first
day to the big-tech bar.

**Live:** https://interview-ladder.vercel.app

## Contents

1. [The problem](#1-the-problem)
2. [What it does](#2-what-it-does)
3. [How to use it](#3-how-to-use-it)
4. [Tools and technologies](#4-tools-and-technologies)
5. [System design](#5-system-design)
6. [Engineering highlights](#6-engineering-highlights)
7. [Run it locally](#7-run-it-locally)
8. [Operating it](#8-operating-it)
9. [Limitations and next steps](#9-limitations-and-next-steps)

## 1. The problem

Preparing for interviews usually goes wrong in predictable ways:

| Problem | How Interview Ladder answers it |
|---|---|
| Questions are scattered across blogs, videos and lists | One catalog of 38 topics in 8 tracks |
| No sense of difficulty or where to start | Every question is marked Basic, Mid, Advanced or FAANG |
| Reading an answer feels like knowing it | The answer stays hidden until you ask, then you mark yourself |
| What you learned last week is gone this week | Spaced repetition brings questions back on a schedule |
| Practice is hard to keep up | Streaks, a daily goal, an activity calendar and a leaderboard |
| Generic mock rounds do not match the job | Build your own timed interview for a role, and earn badges for passing |

## 2. What it does

- **Learn:** browse tracks and topics, filter as you type, flip through a card deck of one question
  per topic, and read model answers without an account.
- **Practise:** flashcard sessions with keyboard shortcuts.
- **Mock interviews:** build your own from a role (Frontend, Backend, Fullstack) or hand-picked
  topics, choose levels, question count and a time limit (or untimed). Grade yourself as you go,
  resume an unfinished interview, and review past results. A score of 70% or more passes.
- **Badges:** earned by finishing interviews, such as First interview, role-ready badges, Flawless,
  Quick thinker, Cleared the FAANG bar and Marathon. They show on your profile and on Practice.
- **Remember:** mark a question "Got it" or "Review again" and it returns when due.
- **Track:** points, streaks, a daily goal, an activity calendar and progress per topic. Likes,
  bookmarks, marks and follows update at once and roll back if the request fails.
- **Contribute:** add questions and answers, like, save, follow people and keep private notes.
- **Moderate:** moderators and admins hide or dismiss reported content.

The tracks are Foundations, Frontend, Backend, Databases, System design, DevOps and tooling,
AI engineering and Behavioral rounds.

## 3. How to use it

1. **Pick a topic** under Learn and start at Basic.
2. **Answer before you look.** Say it aloud, then open the model answer.
3. **Sign in** with Google or GitHub to keep your progress.
4. **Mark it honestly.** Missed questions come back soon, known ones later.
5. **Return daily** and open Practice, then *Review due*.
6. **Test yourself** with a mock interview on Practice when a topic feels solid.

| Key | Action |
|---|---|
| `/` | Search |
| `Space` or `A` | Show the answer |
| `G` | Got it |
| `R` | Review again |
| `N` | Skip |

## 4. Tools and technologies

| Area | Used | Why |
|---|---|---|
| Frontend | Next.js 16.5 (App Router), React 19, TypeScript | Server rendering, so answers are readable by search engines |
| Styling | Tailwind CSS 4, lucide-react, next-themes | Design tokens with light and dark themes |
| Editor | Tiptap | Rich text answers and notes with code blocks |
| API | Go 1.26, `net/http` | Small, typed and fast, inside the same project |
| Database | PostgreSQL (Neon in production), `pgx` | Relational data, full-text search, transactions |
| Migrations | `goose`, embedded in the Go code | Versioned schema, safe to run concurrently |
| Content | Markdown via `goldmark`, sanitising via `bluemonday` | Editorial and user text rendered safely |
| Sign-in | Google and GitHub OAuth 2.0 | No passwords to store |
| Quality | Go tests, ESLint, Prettier, GitHub Actions | Every change is checked the same way |
| Hosting | Vercel | Runs the pages and the Go route |

> Go route handlers (`experimental.goRoutes`) are **experimental** in Next.js 16.5 and require
> Turbopack.

## 5. System design

### Design priorities

In order. When two conflict, the higher one wins.

1. **Security:** user input is never trusted.
2. **Data integrity:** points, streaks and schedules stay correct under repeats and retries.
3. **Simplicity:** one project, one deployment, one database.
4. **Low latency:** few database round trips.
5. **Cost:** fits small hosting plans.

### Architecture

```mermaid
flowchart TD
    B[Browser] -->|page request| P["Proxy: CSP nonce"]
    P --> S["Next.js server components"]
    S -->|"HTTP, forwarding the cookie"| R["Go route /api/*"]
    B -->|"actions: fetch /api/*"| R
    R --> M["Middleware: timeout, origin check, session, rate limit"]
    M --> H[Handlers]
    H --> DB[(PostgreSQL)]
    B -->|OAuth redirect| O["Google / GitHub"]
    R -->|token exchange| O
```

- **One data layer.** Pages and browser actions both go through the Go API.
- **One function.** A catch-all route hands every `/api` request to Go's router, so the host
  counts a single function.

### Request sequence: marking a question

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Go API
    participant D as PostgreSQL
    B->>A: POST /api/reviews
    A->>A: Check same origin
    A->>D: Load session and user
    A->>D: Count the write against the rate limit
    A->>D: BEGIN, lock the progress row
    alt Known and not yet due
        A-->>B: Unchanged, days until due
    else New, learning or due
        A->>D: Update schedule and review log
        A->>D: Award points once, update streak
        A->>D: COMMIT
        A-->>B: Points and next review
    end
```

### Sign-in sequence

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Go API
    participant G as Google or GitHub
    B->>A: GET /api/auth/{provider}/start
    A-->>B: State and PKCE verifier in a cookie, redirect
    B->>G: Sign in and consent
    G-->>B: Redirect with code
    B->>A: GET /api/auth/{provider}/callback
    A->>A: Check state
    A->>G: Exchange code and verifier
    A->>G: Fetch the verified email
    A->>A: Find or create the user
    A-->>B: Session cookie
```

### Data model

```mermaid
erDiagram
    tracks ||--o{ topics : has
    topics ||--o{ questions : has
    questions ||--o{ answers : has
    users ||--o{ answers : writes
    users ||--o{ sessions : has
    users ||--o{ progress : tracks
    questions ||--o{ progress : "tracked in"
    users ||--o{ point_events : earns
    users ||--|| user_stats : has
    users ||--o{ exams : takes
    exams ||--o{ exam_items : contains
    questions ||--o{ exam_items : "asked in"
    users ||--o{ user_badges : earns
```

### Key decisions and trade-offs

| Decision | Gain | Cost |
|---|---|---|
| Go inside Next.js | One repository and deployment | Relies on an experimental feature |
| Pages call the API over HTTP | One data layer | An extra request per read |
| Nonce-based CSP | Injected scripts cannot run | Pages render per request |
| Sessions in the database | Sign-out and revocation are immediate | A lookup per request |
| Stored counters (likes, answers) | Fast lists | Must be updated with each change |
| Community posts publish at once | No waiting | Relies on reports and moderators |

The reasoning is in [design decisions](docs/DECISIONS.md), and the visual design in
[DESIGN.md](DESIGN.md).

## 6. Engineering highlights

In order of importance.

### Security

- OAuth with `state` and PKCE; only verified emails are accepted.
- Session tokens are random, stored as SHA-256 hashes and sent in `HttpOnly`, `SameSite` cookies.
- Cross-site writes are refused by checking `Sec-Fetch-Site` and `Origin`.
- User HTML passes an allow-list sanitiser; queries take user values as parameters.
- Content Security Policy with a per-request nonce, plus HSTS and related headers.
- Post-login redirects cannot leave the site.

### Correctness

- **Spaced repetition** based on SM-2: 1 day, then 3, then multiplied by an ease factor, up to
  180 days. A miss returns in 10 minutes.
- **Mock interviews:** questions are fixed when the interview starts, each answer is saved as it
  is given, and finishing is idempotent, so a refresh or retry never double-awards a badge.
- **Idempotent points:** a unique `(user, kind, ref)` key means a repeated action pays once.
- **No schedule gaming:** a card that is not due does not advance.
- **Transactions and row locks** around reviews, likes and contributions.
- **Time-zone aware streaks**, counted in each user's own calendar day.
- **Abuse limits:** 30 contributions a day and 90 writes a minute, counted in the database.

### Performance

- Several queries sent in one round trip with `pgx` batches.
- The session, user and stats load in a single query.
- Full-text search on a generated, weighted `tsvector` with GIN and trigram indexes.
- The public catalog is cached in memory for a minute.
- A small connection pool that works with a transaction-mode pooler.

### Maintainability

- API responses are Go structs, and a test fails if the TypeScript types drift from them.
- Database tests cover reviews, moderation, account deletion and rate limiting.
- CI runs formatting, vet, tests, lint, type check and build.

### Product quality

- Sitemap, canonical links, structured data and share images for search engines.
- A consistent look on every page (dark by default, light in the toggle), with per-track colours,
  one ladder illustration and reduced-motion support; see [DESIGN.md](DESIGN.md).
- Keyboard shortcuts, a skip link, labelled controls and a mobile bottom bar.
- Deleting an account removes personal data and keeps published posts without a name.

## 7. Run it locally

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

### Environment variables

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

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Serves the production build |
| `npm run migrate` | Applies database migrations and loads any `.qa` files |
| `npm run typecheck` | Type check |
| `npm run lint` | ESLint |
| `npm run format` | Formats with Prettier |
| `go test ./internal/...` | Go tests |

`npm run migrate` changes whichever database `.env` points at. It does not run during the build.

Tests that need Postgres run only when `TEST_DATABASE_URL` names a throwaway database, and are
skipped otherwise:

```sh
docker run --rm -d -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:17-alpine
TEST_DATABASE_URL='postgres://postgres:test@127.0.0.1:55432/postgres?sslmode=disable' go test ./internal/...
```

GitHub Actions runs the checks and a build on every pull request and push to `main`.

### Project layout

| Path | What it holds |
|---|---|
| `src/app/` | Pages, icons, sitemap and share image |
| `src/app/api/[...path]/route.go` | Passes every `/api` request to the Go router |
| `src/components/`, `src/lib/` | Shared UI (exam builder and runner, topic deck, filter, badges) and server helpers |
| `src/proxy.ts` | Content Security Policy |
| `internal/api/` | The API; endpoints are listed in `router.go` (mock interviews are in `exams.go`) |
| `internal/content/` | Topics and the `.qa` loader |
| `internal/db/migrations/` | Database schema |
| `cmd/migrate/`, `scripts/` | The migration command |

## 8. Operating it

### Adding questions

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

### Backups

The database is the only full copy of the question bank and of user data, so back it up
regularly. `pg_dump` does not read `.env`, so pass the direct connection string:

```sh
pg_dump "<direct connection string>" > ../ladder-backup.sql
```

The file contains user data. Keep it out of the repository.

### Deploying

1. Create the database and set the environment variables on your host. Leave `DEV_LOGIN` unset.
2. Set `APP_ORIGIN` before building, because `robots.txt` is generated at build time.
3. Create the OAuth apps with these callback addresses:
   - `$APP_ORIGIN/api/auth/google/callback`
   - `$APP_ORIGIN/api/auth/github/callback`
4. Run `npm run migrate` against the production database.
5. Deploy. To host it yourself, run `npm run build && npm start`; the build needs Go installed.

If the database driver rejects `channel_binding`, remove that parameter from the connection
string.

## 9. Limitations and next steps

In priority order.

1. Backups are manual.
2. No error tracking or uptime monitoring.
3. Search and other reads are not rate limited.
4. Community posts are not reviewed before they appear.
5. Not built yet: notifications, study plans, a daily challenge, tags, editing a
   published community question and merging duplicates.
