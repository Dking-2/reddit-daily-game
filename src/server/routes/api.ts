import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  ErrorResponse,
  InitResponse,
  ShareRequest,
  ShareResponse,
  SubmitRequest,
  SubmitResponse,
  SubscribeResponse,
} from '../../shared/api';
import {
  dayLabel,
  dayNumberFor,
  generatePuzzle,
  msUntilNextDay,
  rate,
  replay,
  routePicture,
} from '../../shared/puzzle';
import { K, SCORE_SCALE } from '../core/keys';
import { beatPercent } from '../../shared/rank';
import {
  avatarFor,
  readBoard,
  readMine,
  readStats,
  readStreak,
} from '../core/stats';

export const api = new Hono();

const fail = (message: string): ErrorResponse => ({ type: 'error', message });

/** Which puzzle does this post show? Daily posts remember their day. */
const dayForPost = async (
  postId: string | undefined,
  today: number
): Promise<number> => {
  if (!postId) return today;
  const stored = await redis.hGet(K.post(postId), 'day');
  const n = Number(stored);
  return Number.isInteger(n) && n >= 1 && n <= today ? n : today;
};

const currentName = async (): Promise<string | null> => {
  if (!context.userId) return null;
  return (await reddit.getCurrentUsername()) ?? null;
};

api.get('/init', async (c) => {
  try {
    const now = Date.now();
    const today = dayNumberFor(now);
    const postId = context.postId ?? '';
    const day = await dayForPost(postId, today);
    const name = await currentName();
    const [mine, streak, board, avatar] = await Promise.all([
      readMine(day, name),
      readStreak(name, today),
      readBoard(day, name),
      name ? avatarFor(name) : Promise.resolve(null),
    ]);
    return c.json<InitResponse>({
      type: 'init',
      postId,
      subreddit: context.subredditName ?? '',
      username: name,
      avatar,
      puzzle: generatePuzzle(day),
      label: dayLabel(day),
      todayDay: today,
      isToday: day === today,
      nextInMs: msUntilNextDay(now),
      mine,
      streak,
      board,
    });
  } catch (e) {
    console.error('init failed', e);
    return c.json<ErrorResponse>(
      fail('Could not load the garden. Please try again.'),
      500
    );
  }
});

api.get('/board', async (c) => {
  try {
    const today = dayNumberFor(Date.now());
    const asked = Number(c.req.query('day'));
    const day =
      Number.isInteger(asked) && asked >= 1 && asked <= today ? asked : today;
    return c.json(await readBoard(day, await currentName()));
  } catch (e) {
    console.error('board failed', e);
    return c.json<ErrorResponse>(fail('Could not load the leaderboard.'), 500);
  }
});

api.post('/submit', async (c) => {
  try {
    const body = await c.req.json<SubmitRequest>();
    const route =
      typeof body.route === 'string' ? body.route.toUpperCase() : '';
    const today = dayNumberFor(Date.now());
    const day = await dayForPost(context.postId, today);
    const puzzle = generatePuzzle(day);

    // The server never trusts a client-reported score: it re-plays the route.
    const result = replay(puzzle, route);
    if (!result.ok)
      return c.json<ErrorResponse>(
        fail(`That route does not solve today's puzzle (${result.reason}).`),
        400
      );
    const moves = result.moves;

    const name = await currentName();
    if (!name) {
      const stats = await readStats(day);
      return c.json<SubmitResponse>({
        type: 'submit',
        moves,
        par: puzzle.par,
        improved: false,
        saved: false,
        streak: { current: 0, best: 0, solved: 0 },
        beatPercent: beatPercent(stats, moves, false),
        mine: null,
        board: await readBoard(day, null),
      });
    }

    const existing = await readMine(day, name);
    const first = existing === null;
    const improved = first || moves < (existing?.moves ?? Infinity);

    if (improved) {
      await Promise.all([
        redis.zAdd(K.lb(day), {
          member: name,
          score: moves * SCORE_SCALE + Math.floor(Date.now() / 1000),
        }),
        redis.hSet(K.res(day), {
          [name]: JSON.stringify({
            moves,
            route,
            shared: false,
            at: Date.now(),
          }),
        }),
        redis.hIncrBy(K.dist(day), String(moves), 1),
        ...(existing
          ? [redis.hIncrBy(K.dist(day), String(existing.moves), -1)]
          : []),
      ]);
    }

    if (first) {
      // Streaks only move when you solve the *current* day's puzzle.
      const u = await redis.hGetAll(K.user(name));
      const last = Number(u['last'] ?? 0);
      let streak = Number(u['streak'] ?? 0);
      let bestStreak = Number(u['best'] ?? 0);
      let lastDay = last;
      if (day === today) {
        streak = last === today - 1 ? streak + 1 : last === today ? streak : 1;
        lastDay = today;
        bestStreak = Math.max(bestStreak, streak);
      }
      await redis.hSet(K.user(name), {
        last: String(lastDay),
        streak: String(streak),
        best: String(bestStreak),
        solved: String(Number(u['solved'] ?? 0) + 1),
      });
    }

    const [stats, streak, board, mine] = await Promise.all([
      readStats(day),
      readStreak(name, today),
      readBoard(day, name),
      readMine(day, name),
    ]);
    return c.json<SubmitResponse>({
      type: 'submit',
      moves,
      par: puzzle.par,
      improved,
      saved: true,
      streak,
      beatPercent: beatPercent(stats, mine?.moves ?? moves, true),
      mine,
      board,
    });
  } catch (e) {
    console.error('submit failed', e);
    return c.json<ErrorResponse>(
      fail('Could not save your result. Please try again.'),
      500
    );
  }
});

/**
 * "Comment my result". Only ever called from an explicit button press, always
 * posted as the player (runAs USER). A score-only comment is a reply to the
 * stickied results thread; a comment with the player's own message is top-level.
 */
api.post('/share', async (c) => {
  try {
    const { postId } = context;
    const name = await currentName();
    if (!postId || !name)
      return c.json<ErrorResponse>(fail('Log in to comment your result.'), 401);
    const body = await c.req
      .json<ShareRequest>()
      .catch((): ShareRequest => ({}));
    const message = (typeof body.message === 'string' ? body.message : '')
      .trim()
      .slice(0, 280);

    const today = dayNumberFor(Date.now());
    const day = await dayForPost(postId, today);
    const puzzle = generatePuzzle(day);
    const mine = await readMine(day, name);
    if (!mine)
      return c.json<ErrorResponse>(fail('Solve the puzzle first.'), 400);

    const rating = rate(mine.moves, puzzle.par);
    const streak = await readStreak(name, today);
    const header = `${rating.emoji} **Wisp #${day}** · **${mine.moves}** moves (par ${puzzle.par})${
      streak.current > 1 && day === today
        ? ` · 🔥 ${streak.current}-day streak`
        : ''
    }`;
    const picture = routePicture(puzzle, mine.route)
      .map((row) => `>!${row}!<`)
      .join('  \n');
    const text = [header, '', picture, message ? `\n${message}` : '']
      .join('\n')
      .trim();

    const promptId = await redis.hGet(K.post(postId), 'prompt');
    let posted: ShareResponse['posted'];
    if (message) {
      await reddit.submitComment({
        id: postId as `t3_${string}`,
        text,
        runAs: 'USER',
      });
      posted = 'top-level';
    } else if (promptId) {
      await reddit.submitComment({
        id: promptId as `t1_${string}`,
        text,
        runAs: 'USER',
      });
      posted = 'reply';
    } else {
      return c.json<ErrorResponse>(
        fail('Add a short message to share your result in this post.'),
        400
      );
    }
    await redis.hSet(K.res(day), {
      [name]: JSON.stringify({ ...mine, shared: true, at: Date.now() }),
    });
    return c.json<ShareResponse>({ type: 'share', posted });
  } catch (e) {
    console.error('share failed', e);
    return c.json<ErrorResponse>(
      fail('Could not post your comment. Please try again.'),
      500
    );
  }
});

/** "Join r/sub" is its own explicit action, separate from commenting or playing. */
api.post('/subscribe', async (c) => {
  try {
    if (!context.userId)
      return c.json<ErrorResponse>(fail('Log in to join.'), 401);
    await reddit.subscribeToCurrentSubreddit();
    return c.json<SubscribeResponse>({ type: 'subscribe', ok: true });
  } catch (e) {
    console.error('subscribe failed', e);
    return c.json<ErrorResponse>(fail('Could not join the community.'), 500);
  }
});
