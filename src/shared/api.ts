import type { Puzzle } from './puzzle';

export type LeaderRow = {
  rank: number;
  name: string;
  moves: number;
  avatar: string | null;
};

export type Streak = {
  current: number;
  best: number;
  solved: number;
};

export type DayStats = {
  /** Players who have solved this puzzle. */
  players: number;
  /** moves -> number of players whose best is that many moves. */
  histogram: Record<string, number>;
};

export type MyResult = {
  moves: number;
  route: string;
  shared: boolean;
};

export type BoardView = {
  day: number;
  rows: LeaderRow[];
  stats: DayStats;
  /** Present when the viewer is logged in and has solved this day. */
  myRank: number | null;
  myMoves: number | null;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  subreddit: string;
  /** null when the viewer is logged out. */
  username: string | null;
  avatar: string | null;
  puzzle: Puzzle;
  label: string;
  todayDay: number;
  isToday: boolean;
  nextInMs: number;
  mine: MyResult | null;
  streak: Streak;
  board: BoardView;
};

export type SubmitRequest = { route: string };

export type SubmitResponse = {
  type: 'submit';
  moves: number;
  par: number;
  /** True when this is the viewer's new personal best for the day. */
  improved: boolean;
  /** False for logged-out players: nothing was stored. */
  saved: boolean;
  streak: Streak;
  /** Share of other solvers this result beat, or null when nobody else solved. */
  beatPercent: number | null;
  mine: MyResult | null;
  board: BoardView;
};

export type ShareRequest = { message?: string };
export type ShareResponse = { type: 'share'; posted: 'reply' | 'top-level' };

export type SubscribeResponse = { type: 'subscribe'; ok: true };

export type ErrorResponse = { type: 'error'; message: string };
