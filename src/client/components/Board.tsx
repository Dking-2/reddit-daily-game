import type { CSSProperties } from 'react';
import type { Cell, Dir, Puzzle } from '../../shared/puzzle';
import { FireflyArt, ShrineArt, WispArt } from './Art';

export type Trail = { id: number; from: Cell; to: Cell; dir: Dir };

type Props = {
  puzzle: Puzzle;
  pos: Cell;
  got: boolean[];
  look: Dir | null;
  animMs: number;
  delays: number[];
  trails: Trail[];
  stops: Cell[];
  bump: { dir: Dir; n: number } | null;
  won: boolean;
  landed: number;
};

const pct = (n: number, size: number) => `${(n * 100) / size}%`;

const stoneRadius = (x: number, y: number): string => {
  const v = (x * 7 + y * 13) % 4;
  return (
    [
      '38% 46% 40% 44%',
      '46% 38% 44% 40%',
      '42% 42% 36% 48%',
      '36% 44% 46% 40%',
    ][v] ?? '40%'
  );
};

export const Board = ({
  puzzle,
  pos,
  got,
  look,
  animMs,
  delays,
  trails,
  stops,
  bump,
  won,
  landed,
}: Props) => {
  const n = puzzle.size;
  const allGot = got.every(Boolean);
  const tiles = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const stone = puzzle.rows[y]?.[x] === '#';
      tiles.push(
        <div
          key={`${x},${y}`}
          className={`tile ${(x + y) % 2 === 0 ? 'a' : 'b'}`}
        >
          {stone ? (
            <i className="rock" style={{ borderRadius: stoneRadius(x, y) }} />
          ) : null}
        </div>
      );
    }
  }
  const cellBox = (c: Cell): CSSProperties => ({
    left: pct(c.x, n),
    top: pct(c.y, n),
    width: pct(1, n),
    height: pct(1, n),
  });
  return (
    <div
      className={`board${won ? ' won' : ''}`}
      style={{ '--n': n } as CSSProperties}
      role="img"
      aria-label={`Puzzle board, ${n} by ${n}. ${got.filter(Boolean).length} of ${got.length} fireflies collected.`}
    >
      <div className="tiles">{tiles}</div>
      <div
        className={`piece shrine${allGot ? ' awake' : ''}`}
        style={cellBox(puzzle.goal)}
      >
        <ShrineArt />
      </div>
      {stops.map((c, i) => (
        <span key={`s${i}-${c.x},${c.y}`} className="stop" style={cellBox(c)} />
      ))}
      {puzzle.flies.map((f, i) => (
        <div
          key={`f${i}`}
          className={`piece fly${got[i] ? ' caught' : ''}`}
          style={{
            ...cellBox(f),
            transitionDelay: got[i] ? `${delays[i] ?? 0}ms` : '0ms',
          }}
        >
          <FireflyArt />
        </div>
      ))}
      {trails.map((t) => {
        const horizontal = t.dir === 'L' || t.dir === 'R';
        const x0 = Math.min(t.from.x, t.to.x);
        const y0 = Math.min(t.from.y, t.to.y);
        const style: CSSProperties = horizontal
          ? {
              left: pct(x0, n),
              top: pct(t.from.y + 0.3, n),
              width: pct(Math.abs(t.to.x - t.from.x) + 1, n),
              height: pct(0.4, n),
            }
          : {
              left: pct(t.from.x + 0.3, n),
              top: pct(y0, n),
              width: pct(0.4, n),
              height: pct(Math.abs(t.to.y - t.from.y) + 1, n),
            };
        return (
          <span key={t.id} className={`trail trail-${t.dir}`} style={style} />
        );
      })}
      <div
        className="wisp-slot"
        style={{
          width: pct(1, n),
          height: pct(1, n),
          transform: `translate(${pos.x * 100}%, ${pos.y * 100}%)`,
          transitionDuration: `${animMs}ms`,
        }}
      >
        <div
          key={`${landed}-${bump?.n ?? 0}`}
          className={`wisp${bump ? ` bump-${bump.dir}` : landed > 0 ? ' land' : ''}`}
        >
          <WispArt look={look} />
        </div>
      </div>
      {won ? (
        <div className="sparks" style={cellBox(puzzle.goal)} aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <b key={i} style={{ '--a': `${i * 30}deg` } as CSSProperties} />
          ))}
        </div>
      ) : null}
    </div>
  );
};
