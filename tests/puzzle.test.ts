import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dayNumberFor,
  generatePuzzle,
  replay,
  solve,
  slide,
  rate,
  routePicture,
  msUntilNextDay,
} from '../src/shared/puzzle.ts';

test('puzzles are deterministic', () => {
  for (const day of [1, 2, 3, 50, 365]) {
    assert.deepEqual(generatePuzzle(day), generatePuzzle(day));
  }
});

test('every one of the next 400 puzzles is solvable and in-range', () => {
  const started = Date.now();
  for (let day = 1; day <= 400; day++) {
    const p = generatePuzzle(day);
    const route = solve(p);
    assert.ok(route, `day ${day} has a solution`);
    assert.equal(route.length, p.par, `day ${day} par matches BFS`);
    const r = replay(p, route);
    assert.ok(r.ok, `day ${day} optimal route replays`);
    assert.ok(p.par >= 3, `day ${day} is not trivial (par ${p.par})`);
  }
  assert.ok(Date.now() - started < 20_000, 'generation is fast enough');
});

test('replay rejects cheating', () => {
  const p = generatePuzzle(3);
  const route = solve(p);
  assert.ok(route);
  assert.equal(replay(p, route + 'U').ok, false);
  assert.equal(replay(p, route.slice(0, -1)).ok, false);
  assert.equal(replay(p, '').ok, false);
  assert.equal(replay(p, 'X').ok, false);
  assert.equal(replay(p, 'U'.repeat(100)).ok, false);
});

test('slide stops at stones, edges and the shrine', () => {
  const p = {
    size: 5,
    rows: ['.....', '.....', '..#..', '.....', '.....'],
    start: { x: 0, y: 0 },
    goal: { x: 3, y: 0 },
    flies: [{ x: 1, y: 0 }],
  };
  const r = slide(p, p.start, 'R');
  assert.deepEqual(r.end, { x: 3, y: 0 });
  assert.deepEqual(r.collected, [0]);
  assert.equal(slide(p, { x: 0, y: 0 }, 'U').path.length, 0);
  assert.deepEqual(slide(p, { x: 2, y: 1 }, 'D').end, { x: 2, y: 1 });
});

test('day numbering rolls over at midnight Pacific (08:00 UTC)', () => {
  const before = Date.UTC(2026, 11, 3, 7, 59, 59);
  const after = Date.UTC(2026, 11, 3, 8, 0, 0);
  assert.equal(dayNumberFor(after), dayNumberFor(before) + 1);
  assert.equal(dayNumberFor(Date.UTC(2026, 11, 1, 9)), 1);
  assert.equal(msUntilNextDay(after), 86_400_000);
  assert.equal(msUntilNextDay(before), 1000);
});

test('rating and share picture', () => {
  assert.equal(rate(5, 5).label, 'Perfect glide');
  assert.equal(rate(9, 5).label, 'Found the way');
  const p = generatePuzzle(10);
  const route = solve(p) ?? '';
  const pic = routePicture(p, route);
  assert.equal(pic.length, p.size);
  assert.ok(pic.join('').includes('⛩️'));
});
