# David's steps — Reddit Game of the Day Hackathon (due **Tue Dec 8, 2026, 6:00 PM PST**)

The code is built and passes typecheck, lint, unit tests and the production build. Everything below needs **your** logins, so nothing here has been done for you. Nothing has been submitted or posted anywhere. **The Devpost submission itself is yours to approve and press.**

Budget about **60–90 minutes**, spread over a day if you like. Aim to be finished by **Mon Dec 7** so Tuesday is just buffer.

## 0. Prerequisites (10 min)
- A **Reddit account** you can log in with (your normal one is fine).
- **Node 24+** and git on the computer you'll use (`node -v`). The project's `.nvmrc` says 24.
- A **Devpost account**, registered for the hackathon: <https://redditgameofday2026.devpost.com/> → **Join hackathon**.
- A **Devvit developer account**: go to <https://developers.reddit.com>, sign in with Reddit and accept the developer terms.
- Optional but worth it: join **r/Devvit** and the Devvit Discord and answer a question or two before Dec 8 — that qualifies you for the **Devvit Helpers** award ($500 × 6).

## 1. Get the code (5 min)
The code could **not** be pushed to GitHub automatically: the connected GitHub tools can read repos and manage PRs/issues but cannot create a repository or push, and the box's `gh` CLI isn't logged in. It's committed locally in `/workspace/bounties/reddit-devvit/` (and bundled as `/workspace/bounties/reddit-devvit.bundle` / `.tar.gz`). To publish it to your GitHub (`Dking-2`) — ask Bounty Hunter to do it once `gh auth login` is done on the box, or do it yourself:

```bash
# on a machine where the repo folder exists (or after extracting the .tar.gz)
cd reddit-devvit
gh auth login                                   # once
gh repo create Dking-2/reddit-daily-game --public --source=. --remote=origin --push \
  --description "Wisp - a daily sliding puzzle for Reddit (Devvit Web)"
npm install
npm run check        # should end with "Build complete"
```
(MIT license is already included.)

## 2. Log in to Devvit (2 min) — **needs you**
```bash
npx devvit login
```
It opens a browser (or gives you a code) to authorize the CLI with your Reddit account.

## 3. Create the public test subreddit (5 min) — **needs you**
- <https://www.reddit.com/subreddits/create> → pick any unused name, e.g. `wisp_garden_test`.
- **Community type: Public** (the rules require a public test subreddit, **under 200 members**). Don't promote it beyond judges.
- You must be a moderator (the creator is).
- Optional alternative to public: install the helper app <https://developers.reddit.com/apps/devvit-dev-bot> so admins can auto-join.

## 4. Upload the app (3 min) — **needs you**
```bash
npx devvit upload
```
- First run asks you to create the app (name comes from `devvit.json` → **`wisp-daily`**). App names must be unique, lowercase, 3–16 chars. If it says the name is taken, edit `"name"` in `devvit.json` (e.g. `wisp-daily-dk`) and re-run.
- This creates the **app listing**: `https://developers.reddit.com/apps/wisp-daily` ← you'll paste this into Devpost.
- ⚠️ **Do NOT run `devvit publish`** or submit for app review. The hackathon says the app should stay private/unpublished; uploading is enough.

## 5. Install it in your test subreddit and create the demo post (5 min) — **needs you**
Either:
- **Playtest (easiest, live):** `npx devvit playtest r/<your_test_subreddit>` (keep it running while you test), **or**
- **Install the uploaded version:** open `https://developers.reddit.com/apps/wisp-daily` → **Install** → choose your test subreddit.

Installing runs the `onAppInstall` trigger, which **creates today's "Wisp #N" post** automatically (with a stickied results-thread comment). If no post appears, in your subreddit open the three-dot/mod menu → **Create today's Wisp post**.

Then:
1. Open the post on **reddit.com** and in the **Reddit mobile app**. Tap **Play**. Solve it (or just try a few moves).
2. Check: the result card appears, the leaderboard shows you, **Comment my result** posts a spoiler comment as you (during *playtest* it may post from the app account — that is a documented playtest limitation; it posts as you once the version is approved).
3. Copy the **post URL** — this is the "demo post" link for Devpost.
4. The judges score from this post, so make sure it's **public** and shows the game on first open. If you want it to look alive, get 3–5 friends to solve it (a populated histogram/leaderboard looks much better).

> Heads-up: after you finish step 5, no more manual posts are needed. The scheduler (cron `5 8 * * *` UTC = ~midnight Pacific) posts each new day's puzzle automatically while the app is installed.

## 6. Record the demo video (15 min) — **needs you**
Follow `DEMO_SCRIPT.md` (≈55 seconds — the rules say *under 1 minute*). Upload it **public** to YouTube and copy the link.

## 7. Developer feedback survey (10 min, optional but a shot at $200) — **needs you**
Open the "Developer Platform feedback" survey linked from the Devpost page and paste answers from `FEEDBACK.md`. It must be submitted before **Dec 8, 6:00 PM PST**, and you only get one form per entrant.

## 8. Submit on Devpost (15 min) — **only you press Submit**
Go to the hackathon → **Enter a Submission** and fill in from `DEVPOST.md`:
- **Project name / tagline / description:** from `DEVPOST.md`.
- **App listing link:** `https://developers.reddit.com/apps/wisp-daily` (whatever step 4 produced).
- **Demo post link** and **test subreddit link:** from step 5 and 3.
- **Video link:** YouTube link from step 6.
- **Public repository link (optional):** the GitHub repo.
- **Images:** upload a few screenshots. `docs/screenshots/` has previews from the local harness; **better to take 3–4 fresh ones from the real Reddit post** (feed card, mid-puzzle, result card, leaderboard).
- **Best Ported Daily Game:** leave **unchecked** — Wisp is an original game, not a port.
- **AI note:** the rules allow AI assistance but warn against "AI slop". Wisp has its own design and the write-up doesn't claim otherwise; if you want to be transparent, add one honest line in the description (your call).
- Review the **Official Rules** checkbox, then **Submit**. You can save drafts and edit until **Dec 8, 6:00 PM PST**.

## 9. After submitting
- Keep the test subreddit **public** and the app **installed** through the **judging period (ends Dec 16, 6 PM PT)**; winners are announced around **Dec 17**.
- Don't publish the app until after the hackathon (Reddit asks entrants to wait).
- If anything breaks, `npx devvit playtest r/<sub>` shows server logs; `npx devvit logs r/<sub>` also works.

## Payout (if you win)
Reddit/Devpost will contact you for payment details after winners are announced. Prizes are cash; we'll route it toward your Robinhood account as planned — nothing to set up now.

## Quick troubleshooting
| Symptom | Fix |
| --- | --- |
| `npx devvit upload` says name taken | Change `"name"` in `devvit.json`, re-run. |
| No post after install | Subreddit mod menu → **Create today's Wisp post**. |
| "Comment my result" fails | The app account may lack sticky/mod rights; it falls back to top-level only when you add a note. Make the app a mod (or add a note to your comment). |
| Blank game | Run `npm run build` first; `devvit upload` bundles `dist/`. |
