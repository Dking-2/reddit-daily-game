import type { DayStats } from './api';

/** Share of *other* solvers whose best was strictly worse than `moves`. */
export const beatPercent = (
  stats: DayStats,
  moves: number,
  mineAlreadyCounted: boolean
): number | null => {
  const others = stats.players - (mineAlreadyCounted ? 1 : 0);
  if (others <= 0) return null;
  let worse = 0;
  for (const [m, count] of Object.entries(stats.histogram)) {
    if (Number(m) > moves) worse += Number(count) || 0;
  }
  return Math.round((worse / others) * 100);
};
