/**
 * Wisp puzzle engine. Pure, dependency-free and deterministic: the client and
 * the server both import this file, so the puzzle every player sees is
 * identical and the server can re-play a submitted route to verify it.
 *
 * Rules
 *  - A wisp sits on a grid with mossy stones (#) and open floor (.).
 *  - A move sends the wisp sliding in a direction until the next cell is a
 *    stone or the edge of the garden. The shrine also catches the wisp.
 *  - Any firefly the wisp glides over (or stops on) is collected.
 *  - Solve it by collecting every firefly and then stopping on the shrine.
 *  - Score = number of moves. Par = the minimum possible (found by BFS).
 */

export type Dir = 'U' | 'D' | 'L' | 'R';
export type Cell = { x: number; y: number };

export type Puzzle = {
  /** Day index since launch, 1-based. */
  day: number;
  size: number;
  /** One string per row. '#' = stone, '.' = floor. */
  rows: string[];
  start: Cell;
  goal: Cell;
  flies: Cell[];
  par: number;
  /** 1 (gentle) .. 5 (devious) */
  difficulty: number;
};

export const DIRS: readonly Dir[] = ['U', 'D', 'L', 'R'];
export const DELTA: Record<Dir, Cell> = {
  U: { x: 0, y: -1 },
  D: { x: 0, y: 1 },
  L: { x: -1, y: 0 },
  R: { x: 1, y: 0 },
};

export const MAX_ROUTE_LENGTH = 60;

/* ------------------------------ day numbering ----------------------------- */

const DAY_MS = 86_400_000;
/** The puzzle day rolls over at 08:00 UTC = midnight Pacific (standard time). */
const ROLLOVER_OFFSET_MS = 8 * 60 * 60 * 1000;
/** Puzzle #1 is the day starting 2026-12-01 08:00 UTC. */
const FIRST_DAY_INDEX = Math.floor(Date.UTC(2026, 11, 1) / DAY_MS);

export const dayNumberFor = (nowMs: number): number => {
  const dayIndex = Math.floor((nowMs - ROLLOVER_OFFSET_MS) / DAY_MS);
  return Math.max(1, dayIndex - FIRST_DAY_INDEX + 1);
};

/** Milliseconds until the next puzzle unlocks. */
export const msUntilNextDay = (nowMs: number): number => {
  const intoDay = (nowMs - ROLLOVER_OFFSET_MS) % DAY_MS;
  return DAY_MS - ((intoDay + DAY_MS) % DAY_MS);
};

/** A friendly label such as "Thu, Dec 3". Uses UTC fields of a shifted date. */
export const dayLabel = (day: number): string => {
  const ms = (FIRST_DAY_INDEX + day - 1) * DAY_MS;
  return new Date(ms).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
};

const weekdayFor = (day: number): number =>
  new Date((FIRST_DAY_INDEX + day - 1) * DAY_MS).getUTCDay();

/* --------------------------------- random --------------------------------- */

const hashSeed = (a: number, b: number): number => {
  let h = 2166136261 ^ a;
  h = Math.imul(h ^ (b + 0x9e3779b9), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
};

const mulberry32 = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ------------------------------- difficulty ------------------------------- */

type Plan = {
  size: number;
  flies: number;
  minPar: number;
  maxPar: number;
  density: number;
  difficulty: number;
};

/** Sunday .. Saturday. The week ramps up from gentle Monday to devious Sunday. */
const WEEK_PLAN: readonly Plan[] = [
  { size: 9, flies: 4, minPar: 11, maxPar: 16, density: 0.24, difficulty: 5 }, // Sun
  { size: 7, flies: 1, minPar: 4, maxPar: 6, density: 0.22, difficulty: 1 }, // Mon
  { size: 7, flies: 2, minPar: 5, maxPar: 8, density: 0.24, difficulty: 2 }, // Tue
  { size: 8, flies: 2, minPar: 6, maxPar: 9, density: 0.24, difficulty: 3 }, // Wed
  { size: 8, flies: 3, minPar: 7, maxPar: 11, density: 0.25, difficulty: 3 }, // Thu
  { size: 8, flies: 3, minPar: 9, maxPar: 13, density: 0.26, difficulty: 4 }, // Fri
  { size: 9, flies: 3, minPar: 10, maxPar: 14, density: 0.25, difficulty: 4 }, // Sat
];

/* ---------------------------------- core ---------------------------------- */

type Layout = Pick<Puzzle, 'size' | 'rows' | 'start' | 'goal' | 'flies'>;

export const isStone = (
  p: Pick<Puzzle, 'rows' | 'size'>,
  x: number,
  y: number
): boolean =>
  x < 0 || y < 0 || x >= p.size || y >= p.size || p.rows[y]?.[x] === '#';

const sameCell = (a: Cell, b: Cell): boolean => a.x === b.x && a.y === b.y;

export type Slide = {
  /** Every cell entered, in order (empty when the move is blocked). */
  path: Cell[];
  /** Indices (into puzzle.flies) collected along the way. */
  collected: number[];
  end: Cell;
};

export const slide = (p: Layout, from: Cell, dir: Dir): Slide => {
  const d = DELTA[dir];
  const path: Cell[] = [];
  const collected: number[] = [];
  let x = from.x;
  let y = from.y;
  while (!isStone(p, x + d.x, y + d.y)) {
    x += d.x;
    y += d.y;
    path.push({ x, y });
    const f = p.flies.findIndex((c) => c.x === x && c.y === y);
    if (f >= 0) collected.push(f);
    if (x === p.goal.x && y === p.goal.y) break;
  }
  return { path, collected, end: { x, y } };
};

/** Breadth-first search over (position, collected-mask). Returns the shortest route. */
export const solve = (p: Layout): string | null => {
  const full = (1 << p.flies.length) - 1;
  const key = (x: number, y: number, m: number) =>
    (m * p.size + y) * p.size + x;
  const seen = new Map<number, { prev: number; dir: Dir }>();
  const startKey = key(p.start.x, p.start.y, 0);
  seen.set(startKey, { prev: -1, dir: 'U' });
  let frontier: { x: number; y: number; m: number }[] = [
    { x: p.start.x, y: p.start.y, m: 0 },
  ];
  while (frontier.length > 0) {
    const next: typeof frontier = [];
    for (const s of frontier) {
      const k = key(s.x, s.y, s.m);
      for (const dir of DIRS) {
        const r = slide(p, s, dir);
        if (r.path.length === 0) continue;
        let m = s.m;
        for (const f of r.collected) m |= 1 << f;
        const nk = key(r.end.x, r.end.y, m);
        if (seen.has(nk)) continue;
        seen.set(nk, { prev: k, dir });
        if (m === full && sameCell(r.end, p.goal)) {
          const out: Dir[] = [];
          let cur = nk;
          while (cur !== startKey) {
            const e = seen.get(cur);
            if (!e) break;
            out.push(e.dir);
            cur = e.prev;
          }
          return out.reverse().join('');
        }
        next.push({ x: r.end.x, y: r.end.y, m });
      }
    }
    frontier = next;
  }
  return null;
};

const tryLayout = (rng: () => number, plan: Plan): Layout => {
  const { size } = plan;
  const grid: string[][] = [];
  for (let y = 0; y < size; y++) {
    const row: string[] = [];
    for (let x = 0; x < size; x++) row.push(rng() < plan.density ? '#' : '.');
    grid.push(row);
  }
  const free: Cell[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (grid[y]?.[x] === '.') free.push({ x, y });
  // Fisher–Yates with our seeded rng.
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = free[i];
    const b = free[j];
    if (a && b) {
      free[i] = b;
      free[j] = a;
    }
  }
  const take = (): Cell => free.pop() ?? { x: 0, y: 0 };
  const start = take();
  const goal = take();
  const flies: Cell[] = [];
  for (let i = 0; i < plan.flies; i++) flies.push(take());
  return { size, rows: grid.map((r) => r.join('')), start, goal, flies };
};

const MAX_ATTEMPTS = 600;

/** Deterministically build puzzle number `day`. */
export const generatePuzzle = (day: number): Puzzle => {
  const plan = WEEK_PLAN[weekdayFor(day)] ?? WEEK_PLAN[1]!;
  let best: { layout: Layout; par: number; gap: number } | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = mulberry32(hashSeed(day * 7919, attempt));
    const layout = tryLayout(rng, plan);
    const route = solve(layout);
    if (!route) continue;
    const par = route.length;
    const gap =
      par < plan.minPar
        ? plan.minPar - par
        : par > plan.maxPar
          ? par - plan.maxPar
          : 0;
    if (gap === 0) {
      return { day, ...layout, par, difficulty: plan.difficulty };
    }
    if (!best || gap < best.gap) best = { layout, par, gap };
  }
  if (best)
    return { day, ...best.layout, par: best.par, difficulty: plan.difficulty };
  // Practically unreachable fallback: an open garden with a single firefly.
  const size = 7;
  const rows = Array.from({ length: size }, (_, y) =>
    y === 3 ? '..#...#'.slice(0, size) : '.'.repeat(size)
  );
  const layout: Layout = {
    size,
    rows,
    start: { x: 0, y: 0 },
    goal: { x: 6, y: 6 },
    flies: [{ x: 0, y: 6 }],
  };
  const route = solve(layout) ?? '';
  return { day, ...layout, par: route.length, difficulty: 1 };
};

/* ------------------------------- replay/score ------------------------------ */

export type Replay =
  | { ok: true; moves: number; stops: Cell[]; cells: Cell[] }
  | { ok: false; reason: string };

/**
 * Re-play a route string (e.g. "RDLU"). Valid only if every move actually
 * moves the wisp, and the final move collects the last firefly and stops on
 * the shrine.
 */
export const replay = (p: Puzzle, route: string): Replay => {
  if (route.length === 0) return { ok: false, reason: 'empty route' };
  if (route.length > MAX_ROUTE_LENGTH)
    return { ok: false, reason: 'route too long' };
  let pos = p.start;
  let mask = 0;
  const full = (1 << p.flies.length) - 1;
  const stops: Cell[] = [p.start];
  const cells: Cell[] = [];
  for (let i = 0; i < route.length; i++) {
    const ch = route[i];
    if (ch !== 'U' && ch !== 'D' && ch !== 'L' && ch !== 'R') {
      return { ok: false, reason: 'bad move' };
    }
    const r = slide(p, pos, ch);
    if (r.path.length === 0) return { ok: false, reason: 'blocked move' };
    for (const f of r.collected) mask |= 1 << f;
    cells.push(...r.path);
    pos = r.end;
    stops.push(pos);
    const won = mask === full && sameCell(pos, p.goal);
    if (won) {
      return i === route.length - 1
        ? { ok: true, moves: route.length, stops, cells }
        : { ok: false, reason: 'moves after finish' };
    }
  }
  return { ok: false, reason: 'not solved' };
};

export type Rating = { label: string; emoji: string };

export const rate = (moves: number, par: number): Rating => {
  if (moves <= par) return { label: 'Perfect glide', emoji: '✨' };
  if (moves <= par + 1) return { label: 'Brilliant', emoji: '🌟' };
  if (moves <= par + 3) return { label: 'Well lit', emoji: '🏮' };
  return { label: 'Found the way', emoji: '🕯️' };
};

/**
 * Spoiler-safe emoji picture of a solved route, used in the share comment.
 * Stones 🟫, floor ⬛, route 🟦, stops 🟨, fireflies ✨, shrine ⛩️.
 */
export const routePicture = (p: Puzzle, route: string): string[] => {
  const r = replay(p, route);
  if (!r.ok) return [];
  const onRoute = new Set(r.cells.map((c) => `${c.x},${c.y}`));
  const stops = new Set(r.stops.map((c) => `${c.x},${c.y}`));
  const lines: string[] = [];
  for (let y = 0; y < p.size; y++) {
    let line = '';
    for (let x = 0; x < p.size; x++) {
      const k = `${x},${y}`;
      if (p.rows[y]?.[x] === '#') line += '🟫';
      else if (p.goal.x === x && p.goal.y === y) line += '⛩️';
      else if (p.flies.some((f) => f.x === x && f.y === y)) line += '✨';
      else if (stops.has(k)) line += '🟨';
      else if (onRoute.has(k)) line += '🟦';
      else line += '⬛';
    }
    lines.push(line);
  }
  return lines;
};
