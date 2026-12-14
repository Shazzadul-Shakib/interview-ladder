# Decisions

**One Next.js project with Go route handlers.** The owner asked for a single project. This
replaces the brief's separate Go server, using Next.js 16.5's `experimental.goRoutes`. Its
limits: experimental, Turbopack only, no WebSockets.

**One catch-all Go route** (`src/app/api/[...path]`) in front of `net/http`'s router. A file
per endpoint follows Next.js routing better, but Vercel counts each as a function and the Hobby
plan allows 12.

**Pages read through the API.** Server components call it over HTTP at `INTERNAL_ORIGIN`, so
there is one data layer. The cost is one local request per read.

**Four levels** (Basic, Mid, Advanced, FAANG), as the owner asked, instead of the brief's five.
The schema still allows five.

**The database holds the question bank**, as the owner asked. `.qa` files only add or update
questions when `npm run migrate` runs, so database backups are the only full copy once the files
are deleted.

**Community questions publish at once.** Reports and moderators handle abuse; there is a daily
limit of 30 contributions.

**Questions are flashcards.** Multiple choice exists in the schema but has no content or UI.

**Rate limiting is in memory, per process.** Move it to a shared store when running several
instances.

**Migrations are run by hand** (`npm run migrate`), not at start-up.

**Cache Components is off.** The nonce-based CSP needs pages rendered per request.

**`questions.answer_text`** holds a copy of the editorial answer, because a generated search
column cannot read another table.

## Not built yet

Notifications, badges, study plans, a daily challenge, tags, editing a published community
question, and merging duplicates. Their tables exist.
