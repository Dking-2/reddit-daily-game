import './index.css';

import { requestExpandedMode, showLoginPrompt } from '@devvit/web/client';
import {
  StrictMode,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { getJson } from './api';
import { MiniBoard } from './components/MiniBoard';
import { countdown, plural } from './fmt';

const Pips = ({ n }: { n: number }) => (
  <span className="pips" role="img" aria-label={`Difficulty ${n} of 5`}>
    {Array.from({ length: 5 }, (_, i) => (
      <i key={i} className={i < n ? 'on' : ''} />
    ))}
  </span>
);

export const Splash = () => {
  const [data, setData] = useState<InitResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getJson<InitResponse>('/api/init')
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  const play = (e: ReactMouseEvent) =>
    requestExpandedMode(e.nativeEvent, 'game');

  if (failed) {
    return (
      <main className="splash">
        <h1 className="logo">Wisp</h1>
        <p className="muted">The garden is resting. Tap to try again.</p>
        <button className="btn big-btn" onClick={play}>
          Open
        </button>
      </main>
    );
  }

  const p = data?.puzzle;
  const solved = data?.mine ?? null;
  return (
    <main className="splash">
      <div className="splash-text">
        <p className="eyebrow">
          {data ? `No. ${data.puzzle.day} · ${data.label}` : 'Daily puzzle'}
        </p>
        <h1 className="logo">Wisp</h1>
        <p className="tag">Slide. Gather the fireflies. Stop at the shrine.</p>
        {p ? (
          <p className="meta">
            <Pips n={p.difficulty} /> <span className="dot">·</span>{' '}
            {plural(p.flies.length, 'firefly', 'fireflies')}{' '}
            <span className="dot">·</span> par {p.par}
          </p>
        ) : (
          <p className="meta">&nbsp;</p>
        )}
        {data ? (
          solved ? (
            <p className="status ok">
              Solved in {solved.moves}
              {data.streak.current > 0
                ? ` · 🔥 ${data.streak.current}-day streak`
                : ''}
            </p>
          ) : (
            <p className="status">
              {data.board.stats.players > 0
                ? `${plural(data.board.stats.players, 'player')} solved this today`
                : 'Be the first to solve it'}
              {data.streak.current > 0 ? ` · 🔥 ${data.streak.current}` : ''}
            </p>
          )
        ) : (
          <p className="status">&nbsp;</p>
        )}
        <div className="row">
          <button className="btn big-btn" onClick={play}>
            {solved ? 'See results' : 'Play'}
          </button>
        </div>
        {data && !data.username ? (
          <button className="link" onClick={() => showLoginPrompt()}>
            Log in to save your streak
          </button>
        ) : data?.isToday ? (
          <p className="muted small">
            New garden in {countdown(data.nextInMs)}
          </p>
        ) : null}
      </div>
      <div className="splash-art">
        {p ? <MiniBoard puzzle={p} /> : <div className="mini-board skeleton" />}
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
