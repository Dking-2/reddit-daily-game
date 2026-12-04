/**
 * Local preview harness (NOT part of the Devvit app). Serves dist/client and
 * fakes the /api routes in memory so the UI can be previewed in a normal
 * browser:  npm run build && node --experimental-strip-types tools/mock-server.ts
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  dayLabel,
  dayNumberFor,
  generatePuzzle,
  msUntilNextDay,
  replay,
} from '../src/shared/puzzle.ts';

const today = dayNumberFor(Date.now());
const puzzle = generatePuzzle(today);
type Res = { moves: number; route: string; shared: boolean };
const results = new Map<string, Res>([
  ['lantern_lou', { moves: puzzle.par, route: '', shared: false }],
  ['moth_to_flame', { moves: puzzle.par + 1, route: '', shared: false }],
  ['quietfox', { moves: puzzle.par + 2, route: '', shared: false }],
  ['gardenerjane', { moves: puzzle.par + 2, route: '', shared: false }],
  ['sleepy_pebble', { moves: puzzle.par + 5, route: '', shared: false }],
]);
const me = process.env['MOCK_LOGGED_OUT'] ? null : 'dking_test';
let streak = 3;

const board = () => {
  const rows = [...results.entries()]
    .sort((a, b) => a[1].moves - b[1].moves)
    .map(([name, r], i) => ({
      rank: i + 1,
      name,
      moves: r.moves,
      avatar: null,
    }));
  const hist: Record<string, number> = {};
  for (const r of results.values())
    hist[String(r.moves)] = (hist[String(r.moves)] ?? 0) + 1;
  const mine = me ? results.get(me) : undefined;
  return {
    day: today,
    rows: rows.slice(0, 10),
    stats: { players: results.size, histogram: hist },
    myRank: mine ? rows.findIndex((r) => r.name === me) + 1 : null,
    myMoves: mine?.moves ?? null,
  };
};

const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
};
createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const send = (code: number, body: unknown) => {
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === '/api/init') {
    const mine = me ? (results.get(me) ?? null) : null;
    return send(200, {
      type: 'init',
      postId: 't3_x',
      subreddit: 'wisp_test',
      username: me,
      avatar: null,
      puzzle,
      label: dayLabel(today),
      todayDay: today,
      isToday: true,
      nextInMs: msUntilNextDay(Date.now()),
      mine,
      streak: { current: mine ? streak : streak, best: 5, solved: 12 },
      board: board(),
    });
  }
  if (url.pathname === '/api/board') return send(200, board());
  if (url.pathname === '/api/submit') {
    let body = '';
    for await (const c of req) body += c;
    const route = (JSON.parse(body) as { route: string }).route;
    const r = replay(puzzle, route);
    if (!r.ok) return send(400, { type: 'error', message: r.reason });
    const prev = me ? results.get(me) : undefined;
    const improved = !prev || r.moves < prev.moves;
    if (me && improved)
      results.set(me, { moves: r.moves, route, shared: false });
    if (me && !prev) streak += 1;
    const b = board();
    const others = results.size - (me ? 1 : 0);
    const worse = [...results.entries()].filter(
      ([n, v]) => n !== me && v.moves > r.moves
    ).length;
    return send(200, {
      type: 'submit',
      moves: r.moves,
      par: puzzle.par,
      improved,
      saved: Boolean(me),
      streak: { current: me ? streak : 0, best: 5, solved: 13 },
      beatPercent: others ? Math.round((worse / others) * 100) : null,
      mine: me ? results.get(me) : null,
      board: b,
    });
  }
  if (url.pathname === '/api/share' || url.pathname === '/api/subscribe')
    return send(200, { type: 'share', posted: 'reply' });
  let file = url.pathname === '/' ? '/game.html' : url.pathname;
  try {
    const data = await readFile(join('dist/client', file));
    res.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('nope');
  }
}).listen(5173, () =>
  console.log('mock on http://localhost:5173/  (splash.html | game.html)')
);
