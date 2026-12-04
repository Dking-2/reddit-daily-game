# Wisp — a daily sliding puzzle for Reddit

> Slide the wisp. Gather the fireflies. Stop at the shrine.

**Wisp** is a bite-sized daily puzzle built on [Devvit Web](https://developers.reddit.com/docs/capabilities/devvit-web/devvit_web_overview) for Reddit's *Game of the Day* hackathon. Every day the whole community gets the **same** garden to solve. You get one number to chase — **moves** — and a **par** to beat. The result card shows how you stack up against everyone who played, and a spoiler-tagged "Comment my result" button turns each daily post into a conversation about the one tricky slide that cost everyone an extra move.

| Feed post | Playing | Result card | Leaderboard |
| --- | --- | --- | --- |
| ![feed](docs/screenshots/01-feed-post.png) | ![play](docs/screenshots/03-mid-puzzle.png) | ![result](docs/screenshots/04-result.png) | ![board](docs/screenshots/05-leaderboard.png) |

*(Screenshots are from the local preview harness in `tools/`, which fakes the server routes; the UI is the real client build.)*

## How to play

1. **Swipe** (or tap the arrows, or use the arrow keys / WASD). The wisp **slides in a straight line until a stone or the garden wall stops it**.
2. **Glide over every firefly** — you collect them on the way, you don't have to stop on them.
3. **Stop on the shrine.** It lights up once every firefly is collected. (The shrine also *catches* the wisp, so it can be a stepping stone too.)
4. Fewer moves is better. **Par** is the true minimum, found by a breadth-first search, so ★ par is a perfect glide. Undo and Reset are free — only the final route counts.

There is no timer, no lives and no login wall. Logged-out players can play; logging in saves your streak and puts you on the leaderboard.

### The daily loop

- **One garden per day, shared by everyone.** Puzzle *N* is generated deterministically from the day number, so every client, every post and the server all agree. A new post goes up automatically at **midnight Pacific** (08:05 UTC).
- **A week with a shape.** Monday is gentle (7×7, one firefly, par ≈ 4–6); difficulty ramps through the week to a devious Sunday (9×9, four fireflies, par ≈ 11–16).
- **Streaks** 🔥 for solving consecutive days.
- **Result card** (one screen, not several): rating (✨ Perfect glide → 🕯️ Found the way), moves vs. par, streak, rank, "players beaten", and a histogram of how the community did with your bar highlighted.
- **Leaderboard** — fewest moves wins; ties go to whoever got there first. Toggle between today and yesterday. Top players show their Snoovatar.
- **Comment my result** — an explicit, separate button. Posts as *you* (`runAs: 'USER'`) a spoiler-wrapped emoji picture of your route. With no note it replies to the post's stickied results thread; with a note it becomes a top-level comment. (This follows Devvit's [game-score comment guidance](https://developers.reddit.com/docs/guides/best-practices/game-score-comments).)
- **Join r/…** is its own separate action too — never bundled with playing or commenting.
- **Closing the day:** when the next garden is posted, yesterday's sticky is edited into a "final standings" note with the top three.

## Architecture

```
src/
  shared/
    puzzle.ts   # pure engine: PRNG, generator, BFS solver (par), slide(), replay(), rating, share picture
    api.ts      # request/response types shared by client + server
    rank.ts     # "players beaten" maths
  server/       # Hono on Devvit's Node runtime
    index.ts
    routes/api.ts        # /api/init /board /submit /share /subscribe
    routes/menu.ts       # mod menu: "Create today's Wisp post"
    routes/triggers.ts   # onAppInstall → create the first post
    routes/cron.ts       # scheduler: daily post + close yesterday
    core/post.ts         # idempotent daily-post creation, sticky results thread, closing recap
    core/stats.ts        # leaderboard / histogram / streak / avatar helpers (Redis)
  client/
    splash.tsx           # inline feed card: today's garden preview, status, Play
    game.tsx             # expanded game: input, animation, undo/reset, result flow
    components/          # Board, Art (SVG), ResultCard (+leaderboard), MiniBoard
    index.css            # all styling (no UI framework; custom night-garden theme)
tests/puzzle.test.ts     # engine tests (solvability of 400 days, replay anti-cheat, rollover…)
tools/mock-server.ts     # local preview harness (not shipped to Reddit)
devvit.json              # entrypoints, permissions, menu, scheduler cron, trigger
```

### Server-authoritative scoring
The client sends only the **route** (`"LDURUR…"`). The server regenerates the day's puzzle, **re-plays the route**, and rejects it unless every move actually moves the wisp, the last firefly is collected and the final move stops on the shrine. The score is `moves`, so nobody can post an impossible result. Share comments are built on the server from the stored route, not from client text.

### Redis data model (Devvit Redis)

| Key | Type | Purpose |
| --- | --- | --- |
| `day:{n}:post` | string | post id for puzzle *n* (makes post creation idempotent) |
| `post:{postId}` | hash | `day`, `prompt` (stickied results-thread comment id) |
| `day:{n}:lb` | sorted set | member = username, score = `moves·1e10 + unixSeconds` (best first; earlier wins ties) |
| `day:{n}:res` | hash | username → `{moves, route, shared}` (best result) |
| `day:{n}:dist` | hash | moves → player count (powers the histogram and "players beaten") |
| `user:{name}` | hash | `last`, `streak`, `best`, `solved` |
| `ava:{name}` | string | cached Snoovatar URL (24 h) |

Each daily post stores its own day, so **older posts stay playable** and keep their own leaderboard; streaks only advance when you solve *today's* garden.

### Devvit features used
Interactive custom posts (inline splash → expanded `game` entrypoint) · Redis (sorted sets, hashes) · Scheduler cron · Triggers (`onAppInstall`) · Menu actions · Reddit API (`submitCustomPost`, `submitComment` as app and as user, sticky/`distinguish`, comment `edit`, `subscribeToCurrentSubreddit`, `getSnoovatarUrl`) · User actions permissions · `showLoginPrompt`, `showToast`, `requestExpandedMode`.

## Develop

```bash
npm install
npm run check        # typecheck + lint + unit tests + build  (what CI runs)
npm run test:unit    # engine tests only
npm run build        # vite build → dist/client + dist/server

# Preview the UI in any browser, no Reddit login needed (fake in-memory API):
npm run build && node --experimental-strip-types tools/mock-server.ts
#   http://localhost:5173/splash.html   http://localhost:5173/game.html
```

Uploading and playtesting need a Reddit login — see [`DAVID_STEPS.md`](DAVID_STEPS.md). **Do not run `devvit publish`** for the hackathon: the app only needs to be uploaded (it can stay private).

## Docs in this repo
- [`DEVPOST.md`](DEVPOST.md) — submission write-up
- [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md) — under-a-minute demo video script
- [`FEEDBACK.md`](FEEDBACK.md) — Devvit developer-platform feedback
- [`DAVID_STEPS.md`](DAVID_STEPS.md) — the manual steps (login, upload, subreddit, video, submit)

## License
MIT © 2026 David King
