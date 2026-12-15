# Design

Quiet, precise, built for developers. Warm paper neutrals and one jade accent, chosen for long study sessions.

- **Type:** Geist for text, Geist Mono for counts, tags and code.
- **Colour:** tokens in `src/app/globals.css`, light and dark. Jade marks progress, focus and the main answer action.
- **Background:** faint graph paper and one jade glow fixed behind each page, moving with the scroll, asked for by the owner. Study pages (a topic, a question, practice) are plain, also the owner's choice.
- **Surfaces:** lists are hairline rows (`.rows`). Cards are for answers, forms, editors and the topic picker on Learn. Radius 8-12px. Cards, buttons, chips and menus share a gradient edge (`--edge`) that lights up on hover.
- **Topic page:** the four levels are the categories, shown one at a time, with the question list on a solid panel.
- **Finding things:** a type-to-filter box on Learn and on each topic level; a search box in the home hero.
- **Effects:** topic cards and a revealed answer rise in once; a soft light follows the pointer on topic cards. Off with reduced motion.
- **Answers:** `.reading` type, 17px with a 68ch line.
- **Colour coding:** one hue per track (`.hue`, `src/lib/tracks.ts`) on Learn.
- **One look on every page:** dark by default (the owner's choice; light stays in the toggle), `.card` surfaces, a faint aurora, `PageHeader` with an icon tile, and `LadderArt` as the one illustration.
- **Saving:** likes, bookmarks, marks and follows update at once and roll back on failure (`useOptimisticAction`).
- **Keyboard:** `/` opens search; practice sessions have their own keys.
- **Signed out:** no private links (including the leaderboard) or action buttons. Reading is open; "Sign in" is the only invitation.
- **Logo:** the home illustration itself (`src/lib/ladder-svg.ts`), unchanged, in the header, footer, favicon, Apple icon and share image. After editing it, regenerate `src/app/icon.svg` and `favicon.ico`.
