// Level curve "growing-curve" (scoring spec): going from level n to n+1 takes
// 100 + 50(n-1) points, so level n starts at 25(n-1)(n+2). No top level.

import type { LevelCurve } from "./types";

function levelStart(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return 25 * (n - 1) * (n + 2);
}

function levelFor(total: number): number {
  const points = Number.isFinite(total) && total > 0 ? total : 0;
  let level = 1;
  while (levelStart(level + 1) <= points) level += 1;
  return level;
}

export const growingCurve: LevelCurve = { id: "growing-curve", levelFor, levelStart };
