import { useState } from 'react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import type {
  BoardView,
  ShareResponse,
  Streak,
  SubscribeResponse,
} from '../../shared/api';
import { rate } from '../../shared/puzzle';
import { ApiError, getJson, postJson } from '../api';
import { countdown, plural } from '../fmt';

export type ResultData = {
  moves: number;
  par: number;
  improved: boolean;
  saved: boolean;
  streak: Streak;
  beatPercent: number | null;
  shared: boolean;
  board: BoardView;
};

type Props = {
  tab: 'result' | 'board';
  onTab: (t: 'result' | 'board') => void;
  result: ResultData | null;
  board: BoardView;
  par: number;
  day: number;
  todayDay: number;
  subreddit: string;
  username: string | null;
  nextInMs: number;
  onReplay: () => void;
  onClose: () => void;
  onShared: () => void;
};

const Avatar = ({ name, url }: { name: string; url: string | null }) => {
  const [broken, setBroken] = useState(false);
  return url && !broken ? (
    <img className="ava" src={url} alt="" onError={() => setBroken(true)} />
  ) : (
    <span className="ava ph" aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
};

const Histogram = ({
  board,
  par,
  mine,
}: {
  board: BoardView;
  par: number;
  mine: number | null;
}) => {
  const hist = board.stats.histogram;
  const cap = par + 7;
  const buckets: { label: string; count: number; key: number }[] = [];
  for (let m = par; m <= cap; m++) {
    let count = 0;
    for (const [k, v] of Object.entries(hist)) {
      const km = Number(k);
      if (m === cap ? km >= cap : km === m) count += v;
    }
    buckets.push({ label: m === cap ? `${m}+` : String(m), count, key: m });
  }
  const max = Math.max(1, ...buckets.map((b) => b.count));
  const mineKey = mine === null ? null : Math.min(Math.max(mine, par), cap);
  return (
    <div
      className="hist"
      role="img"
      aria-label={`Distribution of ${plural(board.stats.players, 'solver')} by moves`}
    >
      {buckets.map((b) => (
        <div
          key={b.key}
          className={`hist-col${b.key === mineKey ? ' me' : ''}`}
        >
          <span className="hist-count">{b.count > 0 ? b.count : ''}</span>
          <span
            className="hist-bar"
            style={{ height: `${Math.max(4, (b.count / max) * 100)}%` }}
          />
          <span className="hist-label">
            {b.key === par ? '★' : ''}
            {b.label}
          </span>
        </div>
      ))}
    </div>
  );
};

const BoardList = ({
  day,
  todayDay,
  par,
  initial,
  username,
}: {
  day: number;
  todayDay: number;
  par: number;
  initial: BoardView;
  username: string | null;
}) => {
  const [prevView, setPrevView] = useState<BoardView | null>(null);
  const [which, setWhich] = useState<'this' | 'prev'>('this');
  const [loading, setLoading] = useState(false);
  const view = which === 'prev' && prevView ? prevView : initial;
  const prevDay = day - 1;
  const select = async (w: 'this' | 'prev') => {
    setWhich(w);
    if (w === 'this') return;
    setLoading(true);
    try {
      setPrevView(await getJson<BoardView>(`/api/board?day=${prevDay}`));
    } catch {
      showToast("Couldn't load that board.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="boardlist">
      {prevDay >= 1 ? (
        <div className="seg" role="tablist">
          <button
            role="tab"
            aria-selected={which === 'this'}
            onClick={() => void select('this')}
          >
            {day === todayDay ? 'Today' : `#${day}`}
          </button>
          <button
            role="tab"
            aria-selected={which === 'prev'}
            onClick={() => void select('prev')}
          >
            {day === todayDay ? 'Yesterday' : `#${prevDay}`}
          </button>
        </div>
      ) : null}
      {loading ? <p className="muted">Loading…</p> : null}
      {!loading && view.rows.length === 0 ? (
        <p className="muted">No one has lit this garden yet. Be the first.</p>
      ) : null}
      <ol className="rows">
        {(loading ? [] : view.rows).map((r) => (
          <li key={r.name} className={r.name === username ? 'me' : ''}>
            <span className="rank">{r.rank}</span>
            <Avatar name={r.name} url={r.avatar} />
            <span className="who">u/{r.name}</span>
            <span className="mv">
              {r.moves}
              {r.moves <= par && which === 'this' ? ' ✨' : ''}
            </span>
          </li>
        ))}
      </ol>
      {view.myRank !== null && view.myRank > view.rows.length ? (
        <p className="you-row">
          You: #{view.myRank} · {plural(view.myMoves ?? 0, 'move')}
        </p>
      ) : null}
      <p className="muted small">
        {plural(view.stats.players, 'solver')} · ties go to whoever got there
        first
      </p>
    </div>
  );
};

export const ResultCard = (p: Props) => {
  const [composing, setComposing] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<null | 'share' | 'join'>(null);
  const [shared, setShared] = useState(p.result?.shared ?? false);
  const [joined, setJoined] = useState(false);
  const r = p.result;
  const rating = r ? rate(r.moves, r.par) : null;

  const share = async () => {
    setBusy('share');
    try {
      const res = await postJson<ShareResponse>('/api/share', { message });
      showToast(
        res.posted === 'reply'
          ? 'Result posted to the results thread.'
          : 'Comment posted!'
      );
      setShared(true);
      setComposing(false);
      p.onShared();
    } catch (e) {
      showToast(
        e instanceof ApiError ? e.message : 'Could not post your comment.'
      );
    } finally {
      setBusy(null);
    }
  };
  const join = async () => {
    setBusy('join');
    try {
      await postJson<SubscribeResponse>('/api/subscribe');
      setJoined(true);
      showToast(`Welcome to r/${p.subreddit}!`);
    } catch (e) {
      showToast(
        e instanceof ApiError ? e.message : 'Could not join right now.'
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="card-wrap"
      role="dialog"
      aria-modal="true"
      aria-label="Results"
    >
      <div className="card">
        <div className="card-head">
          <div className="seg" role="tablist">
            {r ? (
              <button
                role="tab"
                aria-selected={p.tab === 'result'}
                onClick={() => p.onTab('result')}
              >
                Result
              </button>
            ) : null}
            <button
              role="tab"
              aria-selected={p.tab === 'board'}
              onClick={() => p.onTab('board')}
            >
              Leaderboard
            </button>
          </div>
          <button className="icon-btn" aria-label="Close" onClick={p.onClose}>
            ✕
          </button>
        </div>

        {p.tab === 'result' && r && rating ? (
          <div className="card-body">
            <div className="rating">
              <span className="rating-emoji" aria-hidden="true">
                {rating.emoji}
              </span>
              <h2>{rating.label}</h2>
              <p className="big">
                <b>{r.moves}</b> {r.moves === 1 ? 'move' : 'moves'}{' '}
                <span className="muted">· par {r.par}</span>
              </p>
              {!r.improved && r.saved ? (
                <p className="muted small">Your best stays on the board.</p>
              ) : null}
            </div>
            <div className="chips">
              <div className="chip">
                <b>{r.saved ? `🔥 ${r.streak.current}` : '—'}</b>
                <span>day streak</span>
              </div>
              <div className="chip">
                <b>{r.board.myRank !== null ? `#${r.board.myRank}` : '—'}</b>
                <span>of {r.board.stats.players}</span>
              </div>
              <div className="chip">
                <b>{r.beatPercent !== null ? `${r.beatPercent}%` : '—'}</b>
                <span>players beaten</span>
              </div>
            </div>
            <Histogram
              board={r.board}
              par={r.par}
              mine={r.saved ? r.board.myMoves : r.moves}
            />
            {!r.saved ? (
              <div className="login-nudge">
                <p>Log in to keep your streak and join the leaderboard.</p>
                <button className="btn" onClick={() => showLoginPrompt()}>
                  Log in
                </button>
              </div>
            ) : null}

            {composing ? (
              <div className="compose">
                <label htmlFor="msg" className="small muted">
                  Optional note. Leave it blank to reply to the results thread;
                  add one to post a top-level comment.
                </label>
                <textarea
                  id="msg"
                  value={message}
                  maxLength={280}
                  rows={2}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="That third slide was evil…"
                />
                <div className="row">
                  <button
                    className="btn"
                    disabled={busy === 'share'}
                    onClick={() => void share()}
                  >
                    {busy === 'share' ? 'Posting…' : 'Post comment'}
                  </button>
                  <button
                    className="btn ghost"
                    onClick={() => setComposing(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="actions">
                {r.saved ? (
                  <button
                    className="btn"
                    disabled={shared}
                    onClick={() => setComposing(true)}
                  >
                    {shared ? 'Result commented ✓' : 'Comment my result'}
                  </button>
                ) : null}
                {r.saved && p.subreddit ? (
                  <button
                    className="btn ghost"
                    disabled={joined || busy === 'join'}
                    onClick={() => void join()}
                  >
                    {joined ? 'Joined ✓' : `Join r/${p.subreddit}`}
                  </button>
                ) : null}
                <button className="btn ghost" onClick={p.onReplay}>
                  Try for fewer moves
                </button>
              </div>
            )}
            <p className="muted small center">
              {p.day === p.todayDay
                ? `Next garden in ${countdown(p.nextInMs)}`
                : 'Come back for today’s garden'}
            </p>
          </div>
        ) : (
          <div className="card-body">
            <BoardList
              day={p.day}
              todayDay={p.todayDay}
              par={p.par}
              initial={p.board}
              username={p.username}
            />
          </div>
        )}
      </div>
    </div>
  );
};
