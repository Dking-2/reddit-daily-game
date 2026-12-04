import { reddit, redis } from '@devvit/web/server';
import type {
  BoardView,
  DayStats,
  LeaderRow,
  MyResult,
  Streak,
} from '../../shared/api';
import { K, SCORE_SCALE } from './keys';

const AVATAR_TTL_SECONDS = 60 * 60 * 24;

/** Snoovatar URL for a user, cached in Redis. Never throws. */
export const avatarFor = async (name: string): Promise<string | null> => {
  try {
    const cached = await redis.get(K.avatar(name));
    if (cached !== undefined) return cached === '' ? null : cached;
    const url = (await reddit.getSnoovatarUrl(name)) ?? '';
    await redis.set(K.avatar(name), url, {
      expiration: new Date(Date.now() + AVATAR_TTL_SECONDS * 1000),
    });
    return url === '' ? null : url;
  } catch {
    return null;
  }
};

export const readStats = async (day: number): Promise<DayStats> => {
  const raw = await redis.hGetAll(K.dist(day));
  const histogram: Record<string, number> = {};
  let players = 0;
  for (const [moves, v] of Object.entries(raw)) {
    const n = Math.max(0, Number(v) || 0);
    if (n > 0) histogram[moves] = n;
    players += n;
  }
  return { players, histogram };
};

export const readMine = async (
  day: number,
  name: string | null
): Promise<MyResult | null> => {
  if (!name) return null;
  const raw = await redis.hGet(K.res(day), name);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      moves: number;
      route: string;
      shared?: boolean;
    };
    return {
      moves: parsed.moves,
      route: parsed.route,
      shared: Boolean(parsed.shared),
    };
  } catch {
    return null;
  }
};

export const readBoard = async (
  day: number,
  name: string | null,
  limit = 10
): Promise<BoardView> => {
  const [top, stats, myRankIdx, myScore] = await Promise.all([
    redis.zRange(K.lb(day), 0, limit - 1, { by: 'rank' }),
    readStats(day),
    name ? redis.zRank(K.lb(day), name) : Promise.resolve(undefined),
    name ? redis.zScore(K.lb(day), name) : Promise.resolve(undefined),
  ]);
  const rows: LeaderRow[] = await Promise.all(
    top.map(async (entry, i) => ({
      rank: i + 1,
      name: entry.member,
      moves: Math.floor(entry.score / SCORE_SCALE),
      avatar: i < 5 ? await avatarFor(entry.member) : null,
    }))
  );
  return {
    day,
    rows,
    stats,
    myRank: myRankIdx === undefined ? null : myRankIdx + 1,
    myMoves: myScore === undefined ? null : Math.floor(myScore / SCORE_SCALE),
  };
};

export const readStreak = async (
  name: string | null,
  today: number
): Promise<Streak> => {
  if (!name) return { current: 0, best: 0, solved: 0 };
  const h = await redis.hGetAll(K.user(name));
  const last = Number(h['last'] ?? 0);
  const streak = Number(h['streak'] ?? 0);
  // A streak is still alive if the player solved today's or yesterday's puzzle.
  const alive = last >= today - 1;
  return {
    current: alive ? streak : 0,
    best: Number(h['best'] ?? 0),
    solved: Number(h['solved'] ?? 0),
  };
};
