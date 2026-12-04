# Wisp — Devpost submission write-up

*(Paste each section into the matching Devpost field. Items in ⟦double brackets⟧ must be filled in after upload.)*

## Project name
Wisp

## Elevator pitch (≈200 chars)
A daily sliding puzzle: guide a glowing wisp through a garden of stones, gather the fireflies and stop at the shrine in as few moves as you can. One shared puzzle a day, one number to beat.

## Inspiration
Some of the best daily games on Reddit give a whole community the same small problem and then let people argue about it afterwards. We wanted to build that: a puzzle you can understand in five seconds, that has a real "oh, *that's* the trick" moment, and that is better in a comment thread than on your own.

Sliding puzzles — where a piece keeps moving until something stops it — are a great fit. The rule fits in one sentence, the board is tiny, but the solution space is surprisingly deep, and there is a hard, objective best score (the minimum number of moves). That gives every day a clear **par** to chase and a natural question to discuss: *"how did you get it in 7?"*

We also deliberately avoided making the game *about* Reddit. The Reddit-ness comes from the shared daily puzzle, the leaderboard, the spoiler-tagged result comments, the streaks and the sticky results thread.

## What it does
Every day the whole community gets the same garden (a grid of mossy stones). You swipe, and the wisp **slides in that direction until it hits a stone or the wall**. Glide over every firefly, then **stop on the shrine**. Your score is your move count; **par** is the provably optimal route length.

- **One garden per day, shared by everyone.** A new post appears automatically at midnight Pacific. Older posts stay playable with their own leaderboards.
- **A week with a shape:** a gentle Monday (7×7, one firefly) ramping to a devious Sunday (9×9, four fireflies).
- **Clear end state:** a single result card with your rating (✨ Perfect glide → 🕯️ Found the way), moves vs. par, 🔥 streak, rank, "players beaten", and a histogram of how everyone did with your bar highlighted. A tab switches to the leaderboard (today / yesterday) with Snoovatars for the top players.
- **Comment my result:** an explicit button that posts, *as you*, a spoiler-wrapped emoji picture of your route — as a reply to the post's stickied results thread, or as a top-level comment if you add a note.
- **Join the community** is its own separate button, never bundled with playing or commenting.
- **No login wall.** Logged-out players can play and are nudged to log in at the results screen to save their streak.
- **Accessible and light:** keyboard, swipe, and on-screen controls; shape-coded pieces (not colour-only); reduced-motion support; no sound and no external requests.

## How we built it
- **Devvit Web + React + Vite**, with a Hono server on Devvit's Node runtime. An inline **splash** entrypoint lives in the feed (today's garden preview, your status, Play), and an expanded **game** entrypoint holds the puzzle.
- **A deterministic puzzle engine** (`src/shared/puzzle.ts`) shared by client and server: a seeded PRNG generates a board per day number; a breadth-first search over (position, collected-fireflies) states proves it's solvable and computes **par**; boards are rejected unless par falls in that weekday's difficulty band. We unit-test that the next 400 days are all solvable and in range.
- **Server-authoritative scoring.** The client only sends its route. The server regenerates the puzzle, re-plays the route, and rejects anything that doesn't legitimately solve it. Share comments are composed server-side from the stored route.
- **Devvit Redis** holds the daily leaderboard (a sorted set scored by `moves·1e10 + timestamp` so fewer moves win and earlier solves break ties), each player's best route, a moves histogram for the community chart, and streaks.
- **Scheduler cron + trigger + menu** create each day's post idempotently, sticky a results-thread comment, and edit yesterday's sticky into a final-standings note.
- **Reddit API:** `submitCustomPost`, `submitComment` (as the app for the sticky, and `runAs: 'USER'` for player comments, per Devvit's score-comment guidance), `subscribeToCurrentSubreddit`, `getSnoovatarUrl`.
- Hand-rolled night-garden art in inline SVG and CSS — no UI framework — so the whole thing is small, crisp and fits any viewport.

## Challenges we ran into
- **Making puzzles fair.** Random boards are often trivial or unsolvable. Solving every candidate with BFS and keeping only boards inside a par band fixed both; a week-long difficulty ramp gives the loop a rhythm.
- **Trust.** A leaderboard is only fun if it's honest, so scoring is verified by replay on the server instead of trusting the client.
- **Doing comments the right way.** Devvit asks that apps never post scores automatically, always post as the player, keep actions separate and reply to a single sticky for score-only comments. We designed the result card around those rules (separate buttons for commenting, joining and replaying).
- **Testing without Reddit.** The server routes depend on Devvit's runtime, so we built a small preview harness that fakes the API in memory to iterate on the UI quickly in a normal browser.
- **One result screen.** We kept a single card with two tabs instead of stacking end screens.

## Accomplishments that we're proud of
- A complete daily loop: auto-posted daily garden → play → verified score → rank/streak/histogram → spoiler-safe comment → next-day recap.
- Provably optimal par for every puzzle, and 400 consecutive days of generated puzzles verified solvable.
- A cohesive visual identity that isn't "default web app": a living wisp whose eyes follow its last move, fireflies that bob and burn out as you collect them, a shrine that wakes up when you've gathered them all.
- Compliant with Devvit's rules for user actions and score comments from day one.

## What we learned
Small rules + an objective score make for great conversation. Showing the *distribution* of results (not just a top-10) makes an average run feel like part of something, which is exactly what a shared daily game should do.

## What's next for Wisp
- Optional **streak flair** on the subreddit, with a mod setting to opt in.
- **Community-picked "wild gardens"** — weekly themed boards (wide, or with extra fireflies) suggested in the comments.
- **Hints**: a limited "show the first move" after a few failed attempts.
- A **monthly archive** page and an end-of-week recap post.
- Multiple communities each running their own garden theme.

## Built with
Devvit Web · React 19 · TypeScript · Vite · Hono · Devvit Redis · Devvit Scheduler · Reddit API

## Links to fill in on the Devpost form
- App listing: ⟦https://developers.reddit.com/apps/wisp-daily⟧
- Demo post (public post running the game): ⟦https://www.reddit.com/r/…/comments/…⟧
- Test subreddit (public, < 200 members): ⟦https://www.reddit.com/r/…⟧
- Public repository: ⟦https://github.com/Dking-2/reddit-daily-game⟧
- Demo video (< 1 minute, public on YouTube): ⟦https://youtu.be/…⟧

## Testing instructions for judges
Open the demo post and tap **Play**. Swipe (or use arrow keys): the wisp slides until it hits a stone. Gather all the fireflies, then stop on the shrine. The result card shows your rank and the community histogram; **Comment my result** posts a spoiler-wrapped picture of your route to the results thread. Posts for earlier days stay playable with their own leaderboards.
