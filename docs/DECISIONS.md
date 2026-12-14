# Decisions

**One Next.js project with Go route handlers.** The owner asked for a single project. This
replaces the brief's separate Go server that proxies to Next.js, using Next.js 16.5's
`experimental.goRoutes`. Its limits: experimental, Turbopack only, no WebSockets.

**net/http instead of Gin.** Next.js routes each endpoint to its own `route.go`, so a second
router would have nothing to do.

**Migrations are run by hand** (`npm run migrate`), not at start-up, because no Go code of
ours runs at start-up.

**npm scripts instead of a Makefile**, so the project has one place for commands.

**Cache Components is off.** The brief's nonce-based CSP needs pages rendered per request.

**`questions.answer_text`** holds a copy of the editorial answer, because a generated search
column cannot read another table.
