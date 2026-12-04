# Devvit SDK / platform feedback (for the Most Valuable Feedback award)

The rules say the feedback form must be completed by a registered entrant who has started a project, during the Feedback Period (ends **Tue Dec 8, 2026 6:00 PM PST**), with *actionable* comments Reddit can use to improve the SDKs/docs. Open the "Developer Platform feedback" survey linked from the Devpost page and paste these answers into whichever fields it shows (overall / what worked / what was hard / docs / requests / bugs). **David must submit it** — it needs his Devpost/Reddit login.

> Honesty note: these come from building *Wisp* (Devvit Web 0.15.x, React template) against the docs. We could not run `devvit login` / playtest from the build environment, so anything about live playtest behavior is flagged as "per the docs", not something we observed.

## What worked well
1. **Devvit Web is a genuinely standard stack.** A React + Vite client, a Hono server and one `devvit.json` is exactly what a web developer expects. The `/api/*` fetch pattern removed almost all platform-specific learning.
2. **`llms.txt` and the `.md` versions of every doc page** made it easy to pull accurate, current docs into tooling. This is a real strength; please keep it up to date.
3. **Redis sorted sets and hashes are enough for a full leaderboard + histogram + streak system** with no external service. `zAdd`/`zRange`(`by:'rank'`)/`zRank`/`hIncrBy` covered everything.
4. **The game score-comment guidance** (sticky prompt comment, `runAs: 'USER'`, no auto-posting) is concrete and easy to design around. The "what gets rejected / what is acceptable" lists are the best docs in the set.
5. **Cron in `devvit.json`** for scheduled daily posts is simple and idempotent across deploys.

## What was hard / friction (actionable)
1. **There is no way to run the server routes locally.** `redis`, `reddit` and `context` only exist inside Devvit's runtime, so any server logic (leaderboards, streaks, sharing) can only be exercised through `devvit playtest` on a real subreddit. We ended up writing a throw-away mock server just to iterate on the UI.
   - *Request:* an official `devvit dev --local` (or `@devvit/web/testing`) that provides an in-memory Redis, a stub Reddit client and a fake `context`, so developers can write real integration tests and preview UI without a Reddit login.
2. **Template scaffolding drift.** In the React template, `AGENTS.md` refers to `trpc.ts`, tRPC and `npm run type-check` / `npm run test -- file`, but the template has none of those: it has Hono routes in `routes/api.ts` and scripts `test:types` / `test:unit`. Also `devvit.json` and `package.json` ship with literal `<% name %>` placeholders that fail validation until replaced.
   - *Request:* keep `AGENTS.md` in sync with the template (or generate it from the actual scripts), and have the clone/`npm create` step fill in the app name.
3. **Branded ID types force casts.** `submitComment({ id })` and `getCommentById` take template-literal types (`` `t1_${string}` `` / `` `t3_${string}` ``), but anything read back from Redis (or from a request) is a plain `string`. The template's own `AGENTS.md` says "never cast types".
   - *Request:* export small helpers like `asT1(id)`/`asT3(id)` that validate and narrow, or accept `string` and validate at runtime.
4. **Redis lacks conditional `zAdd` flags.** Best-score leaderboards want "only update if the new score is better" (`GT`/`LT`/`NX`/`XX`). Without them we do read → compare → write, which is racy across simultaneous requests.
   - *Request:* support `zAdd` options (`{ gt: true }`, `{ lt: true }`, `{ nx: true }`) or a documented transaction pattern with `watch`/`multi` for this exact use case.
5. **The scheduler docs don't mention time zones.** Cron appears to be interpreted in UTC. A daily game wants to roll over at a *local* time (we use midnight Pacific). We hard-code an 08:00 UTC offset and 08:05 UTC cron, which will be an hour off during daylight saving.
   - *Request:* a `timezone` field on scheduler tasks (e.g. `"timezone": "America/Los_Angeles"`).
6. **Stickying the results-thread comment needs moderator permission that the docs don't spell out.** The score-comment guide says to `await comment.distinguish(true)` for the pinned prompt, but doesn't say the app account must be a moderator with the right permission, or what error to expect if not. We wrapped it in a try/catch and degrade to a non-sticky prompt.
   - *Request:* document the exact mod permission needed, and provide a lint/dev warning when `distinguish(true)` fails in playtest.
7. **Inline post sizing is under-specified.** `entrypoints.default.height` is `regular | tall`, but the docs don't give pixel heights or a preview of how the inline view is cropped in the mobile feed vs. desktop. Designing a splash card that fits is trial-and-error.
   - *Request:* document the actual heights per surface, and add an "inline preview" mode to playtest that shows the real frame.
8. **User actions behave differently in playtest (per the docs).** Unapproved/playtest apps run `runAs: 'USER'` as the app account unless the owner takes the action, which makes it hard to test the real comment-as-user flow with a second tester.
   - *Request:* a test-mode toggle that lets listed test users act as themselves, or clear guidance for testing user actions with two accounts before approval.
9. **Client SDK outside Reddit.** Importing `@devvit/web/client` in a normal browser works for `context`-free code, but there's no documented behavior for `context`, `requestExpandedMode`, `showToast` etc. when run outside Reddit, which makes component-level dev servers awkward.
   - *Request:* a documented no-op/dev implementation of the client SDK for local previews.

## Documentation suggestions
- Add a **"Build a daily game" end-to-end guide** (scheduled post → per-post state in Redis → leaderboard → score comment → recap). Every daily game needs these same five pieces, and today you assemble them from five separate pages.
- Put a **Redis cookbook** next to the Redis reference: leaderboard with tie-breaks, per-day histograms, streak counters, TTL'd caches (we used `expiration` on `set` for avatar caching).
- In the config reference, show a **complete annotated `devvit.json`** that includes `permissions.reddit.asUser`, `scheduler.tasks`, `menu` and `triggers` together; we pieced it together from several pages (the published JSON Schema was the authority we validated against).
- Add a short **compliance checklist for submitting a game for review** with the user-action rules next to the Devvit Rules, so hackathon entrants don't discover them after building.

## Feature requests (impact order)
1. Local dev/test harness with in-memory Redis and a stub Reddit client (see above).
2. Conditional `zAdd` (`GT`/`LT`/`NX`) and a documented pattern for paginating large leaderboards.
3. Timezone-aware scheduler cron.
4. A first-class **"pinned results thread"** helper (`reddit.ensureStickyComment(postId, text)`) that handles create + distinguish + permission errors.
5. A built-in **per-user, per-post storage** primitive (we model it with `hash` keys like `day:{n}:res`), plus a helper for "streak" semantics.
6. Optional **post flair / user flair** helpers for streak badges, with a moderator opt-in setting surfaced in the install UI.

## Bugs / rough edges noticed
- The template's `README`/`AGENTS.md` mismatches above (docs bug, not runtime).
- `devvit.json` `<% name %>` placeholders in the template are invalid JSON-schema values until substituted.
- With `exactOptionalPropertyTypes` enabled in the shared `tsconfig.base.json` but disabled for the server project, optional-property behavior differs between client and server code in the same template; consider aligning them.

## Overall
Devvit Web is a big step forward — the web-standard client/server split made a full daily game with real persistence achievable in a short build. The biggest improvements for developers would be **local testability** and a **cookbook for daily-game patterns**. We would build on Devvit again.
