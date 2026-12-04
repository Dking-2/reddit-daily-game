import './index.css';

import { showToast } from '@devvit/web/client';
import {
  StrictMode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createRoot } from 'react-dom/client';
import type { BoardView, InitResponse, SubmitResponse } from '../shared/api';
import { type Cell, type Dir, slide } from '../shared/puzzle';
import { beatPercent } from '../shared/rank';
import { ApiError, getJson, postJson } from './api';
import { Board, type Trail } from './components/Board';
import { ResultCard, type ResultData } from './components/ResultCard';
import { plural } from './fmt';

const STEP_MS = 55;
const reduceMotion =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const KEYS: Record<string, Dir> = {
  ArrowUp: 'U',
  ArrowDown: 'D',
  ArrowLeft: 'L',
  ArrowRight: 'R',
  w: 'U',
  s: 'D',
  a: 'L',
  d: 'R',
  k: 'U',
  j: 'D',
  h: 'L',
  l: 'R',
};

type Snapshot = { pos: Cell; got: boolean[]; look: Dir | null };

const Game = ({ init }: { init: InitResponse }) => {
  const { puzzle } = init;
  const fresh = useCallback(() => puzzle.flies.map(() => false), [puzzle]);

  const [pos, setPos] = useState<Cell>(puzzle.start);
  const [got, setGot] = useState<boolean[]>(fresh);
  const [route, setRoute] = useState('');
  const [look, setLook] = useState<Dir | null>(null);
  const [animMs, setAnimMs] = useState(0);
  const [delays, setDelays] = useState<number[]>(() =>
    puzzle.flies.map(() => 0)
  );
  const [trails, setTrails] = useState<Trail[]>([]);
  const [stops, setStops] = useState<Cell[]>([]);
  const [bump, setBump] = useState<{ dir: Dir; n: number } | null>(null);
  const [landed, setLanded] = useState(0);
  const [won, setWon] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [board, setBoard] = useState<BoardView>(init.board);

  const initialResult = useMemo<ResultData | null>(() => {
    if (!init.mine) return null;
    return {
      moves: init.mine.moves,
      par: puzzle.par,
      improved: false,
      saved: true,
      streak: init.streak,
      beatPercent: beatPercent(init.board.stats, init.mine.moves, true),
      shared: init.mine.shared,
      board: init.board,
    };
  }, [init, puzzle.par]);
  const [result, setResult] = useState<ResultData | null>(initialResult);
  const [card, setCard] = useState<null | 'result' | 'board'>(
    initialResult ? 'result' : null
  );

  const history = useRef<Snapshot[]>([]);
  const busyUntil = useRef(0);
  const trailId = useRef(0);
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem('wisp-seen') === '1';
    } catch {
      return true;
    }
  });
  const playing = card === null && !won;
  const caught = got.filter(Boolean).length;
  const allGot = caught === got.length;

  const submit = useCallback(async (finalRoute: string) => {
    setError(null);
    try {
      const res = await postJson<SubmitResponse>('/api/submit', {
        route: finalRoute,
      });
      setBoard(res.board);
      setResult({
        moves: res.moves,
        par: res.par,
        improved: res.improved,
        saved: res.saved,
        streak: res.streak,
        beatPercent: res.beatPercent,
        shared: res.mine?.shared ?? false,
        board: res.board,
      });
      // Let the win animation breathe before the single result card appears.
      window.setTimeout(() => setCard('result'), reduceMotion ? 0 : 1100);
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : 'Could not save your result.'
      );
    }
  }, []);

  const move = useCallback(
    (dir: Dir) => {
      if (!playing || Date.now() < busyUntil.current) return;
      const r = slide(puzzle, pos, dir);
      if (r.path.length === 0) {
        setLook(dir);
        setBump((b) => ({ dir, n: (b?.n ?? 0) + 1 }));
        return;
      }
      setSeen(true);
      try {
        localStorage.setItem('wisp-seen', '1');
      } catch {
        /* storage may be unavailable in the iframe */
      }
      history.current.push({ pos, got, look });
      const step = reduceMotion ? 14 : STEP_MS;
      const ms = r.path.length * step;
      const nextGot = [...got];
      const nextDelays = [...delays];
      for (const f of r.collected) {
        nextGot[f] = true;
        const fly = puzzle.flies[f];
        if (!fly) continue;
        const idx = r.path.findIndex((c) => c.x === fly.x && c.y === fly.y);
        nextDelays[f] = Math.max(0, (idx + 1) * step - 30);
      }
      busyUntil.current = Date.now() + ms + 40;
      setAnimMs(ms);
      setLook(dir);
      setBump(null);
      setPos(r.end);
      setGot(nextGot);
      setDelays(nextDelays);
      setStops((s) => [...s, pos]);
      const id = ++trailId.current;
      setTrails((t) => [...t, { id, from: pos, to: r.end, dir }]);
      window.setTimeout(
        () => setTrails((t) => t.filter((x) => x.id !== id)),
        ms + 700
      );
      window.setTimeout(() => setLanded((n) => n + 1), ms);
      const newRoute = route + dir;
      setRoute(newRoute);
      if (
        r.end.x === puzzle.goal.x &&
        r.end.y === puzzle.goal.y &&
        nextGot.every(Boolean)
      ) {
        window.setTimeout(() => {
          setWon(true);
          void submit(newRoute);
        }, ms + 120);
      }
    },
    [playing, puzzle, pos, got, look, delays, route, submit]
  );

  const undo = useCallback(() => {
    if (!playing || Date.now() < busyUntil.current) return;
    const snap = history.current.pop();
    if (!snap) return;
    busyUntil.current = Date.now() + 200;
    setAnimMs(reduceMotion ? 0 : 160);
    setPos(snap.pos);
    setGot(snap.got);
    setLook(snap.look);
    setDelays(puzzle.flies.map(() => 0));
    setRoute((r) => r.slice(0, -1));
    setStops((s) => s.slice(0, -1));
    setBump(null);
  }, [playing, puzzle.flies]);

  const reset = useCallback(() => {
    history.current = [];
    busyUntil.current = 0;
    setAnimMs(reduceMotion ? 0 : 200);
    setPos(puzzle.start);
    setGot(fresh());
    setRoute('');
    setLook(null);
    setDelays(puzzle.flies.map(() => 0));
    setStops([]);
    setTrails([]);
    setBump(null);
    setWon(false);
    setError(null);
    setCard(null);
  }, [fresh, puzzle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'z' || (e.key === 'Backspace' && !e.metaKey)) return undo();
      if (e.key === 'r') return reset();
      const d = KEYS[e.key];
      if (d) {
        e.preventDefault();
        move(d);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, undo, reset]);

  // Swipe anywhere on the stage.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
    move(
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U'
    );
  };

  const hint = (() => {
    if (error) return error;
    if (won)
      return result ? `Solved in ${result.moves}.` : 'Lit! Saving your result…';
    if (route.length === 0 && !seen)
      return 'Swipe, tap the arrows or press an arrow key. The wisp slides until something stops it.';
    if (route.length === 0)
      return `Gather ${plural(puzzle.flies.length, 'firefly', 'fireflies')}, then stop on the shrine.`;
    if (allGot) return 'All fireflies gathered. Now stop on the shrine.';
    return `${plural(puzzle.flies.length - caught, 'firefly', 'fireflies')} to go.`;
  })();

  const pad = (dir: Dir, label: string, glyph: string) => (
    <button
      className={`pad pad-${dir}${!seen && route.length === 0 ? ' nudge' : ''}`}
      aria-label={label}
      onClick={() => move(dir)}
    >
      {glyph}
    </button>
  );

  return (
    <div className="app">
      <header className="top">
        <div className="title">
          <h1 className="logo sm">Wisp</h1>
          <span className="eyebrow">
            No. {puzzle.day} · {init.label}
          </span>
        </div>
        <div className="hud">
          <span
            className="flies"
            aria-label={`${caught} of ${got.length} fireflies`}
          >
            {got.map((g, i) => (
              <i key={i} className={g ? 'on' : ''} />
            ))}
          </span>
          <span className="moves" aria-live="polite">
            <b>{route.length}</b>
            <small> / par {puzzle.par}</small>
          </span>
          <button
            className="icon-btn"
            aria-label="Leaderboard"
            onClick={() => setCard('board')}
          >
            🏆
          </button>
        </div>
      </header>

      <div
        className="stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <Board
          puzzle={puzzle}
          pos={pos}
          got={got}
          look={look}
          animMs={animMs}
          delays={delays}
          trails={trails}
          stops={stops}
          bump={bump}
          won={won}
          landed={landed}
        />
      </div>

      <p className={`hint${error ? ' err' : ''}`} aria-live="polite">
        {hint}
        {error && route ? (
          <button className="link" onClick={() => void submit(route)}>
            Retry
          </button>
        ) : null}
        {won && result && card === null ? (
          <button className="link" onClick={() => setCard('result')}>
            View results
          </button>
        ) : null}
      </p>

      <footer className="controls">
        <button
          className="btn ghost small-btn"
          onClick={undo}
          disabled={route.length === 0 || won}
        >
          ↶ Undo
        </button>
        <div className="dpad">
          {pad('U', 'Slide up', '▲')}
          {pad('L', 'Slide left', '◀')}
          {pad('D', 'Slide down', '▼')}
          {pad('R', 'Slide right', '▶')}
        </div>
        <button
          className="btn ghost small-btn"
          onClick={reset}
          disabled={route.length === 0 || won}
        >
          ⟲ Reset
        </button>
      </footer>

      {card ? (
        <ResultCard
          tab={card}
          onTab={setCard}
          result={result}
          board={board}
          par={puzzle.par}
          day={puzzle.day}
          todayDay={init.todayDay}
          subreddit={init.subreddit}
          username={init.username}
          nextInMs={init.nextInMs}
          onReplay={reset}
          onClose={() => setCard(null)}
          onShared={() => setResult((r) => (r ? { ...r, shared: true } : r))}
        />
      ) : null}
    </div>
  );
};

const App = () => {
  const [init, setInit] = useState<InitResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    getJson<InitResponse>('/api/init')
      .then((d) => alive && setInit(d))
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : 'Could not load.');
        showToast('Could not load the garden.');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);
  const load = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  if (error)
    return (
      <div className="app center-all">
        <h1 className="logo">Wisp</h1>
        <p className="muted">{error}</p>
        <button className="btn" onClick={load}>
          Try again
        </button>
      </div>
    );
  if (!init)
    return (
      <div className="app center-all">
        <h1 className="logo">Wisp</h1>
        <p className="muted">Lighting the lanterns…</p>
      </div>
    );
  return <Game init={init} />;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
