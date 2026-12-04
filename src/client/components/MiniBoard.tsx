import type { CSSProperties } from 'react';
import type { Puzzle } from '../../shared/puzzle';

/** Static preview of a puzzle, used on the splash screen. */
export const MiniBoard = ({ puzzle }: { puzzle: Puzzle }) => {
  const cells = [];
  for (let y = 0; y < puzzle.size; y++) {
    for (let x = 0; x < puzzle.size; x++) {
      let kind = puzzle.rows[y]?.[x] === '#' ? 'stone' : 'floor';
      if (x === puzzle.start.x && y === puzzle.start.y) kind = 'start';
      else if (x === puzzle.goal.x && y === puzzle.goal.y) kind = 'goal';
      else if (puzzle.flies.some((f) => f.x === x && f.y === y)) kind = 'fly';
      cells.push(<span key={`${x},${y}`} className={`mini-cell ${kind}`} />);
    }
  }
  return (
    <div
      className="mini-board"
      style={{ '--n': puzzle.size } as CSSProperties}
      aria-hidden="true"
    >
      {cells}
    </div>
  );
};
