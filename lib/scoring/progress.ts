// The player's saved progress (player-progress spec, design decisions 4 and 5).
// Parsing is defensive: anything unreadable starts fresh instead of breaking the app.

import { FRESH_PROGRESS, type Progress } from "./types";

export const PROGRESS_KEY = "quiz-ai.progress";
export const PROGRESS_VERSION = 1;

/** What a finished round contributes to progress. */
export interface RoundResult {
  points: number;
  bestStreak: number;
}

/** The subset of the Web Storage API the store needs; tests pass an in-memory fake. */
export type StorageLike = Pick<Storage, "getItem" | "setItem">;

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/** Reads saved progress. Missing, invalid or unknown-format data gives fresh progress. */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return { ...FRESH_PROGRESS };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ...FRESH_PROGRESS };
  }
  if (typeof data !== "object" || data === null) return { ...FRESH_PROGRESS };
  const { version, totalPoints, bestStreak } = data as Record<string, unknown>;
  if (version !== PROGRESS_VERSION || !isCount(totalPoints) || !isCount(bestStreak)) {
    return { ...FRESH_PROGRESS };
  }
  return { totalPoints, bestStreak };
}

export function serializeProgress(progress: Progress): string {
  return JSON.stringify({ version: PROGRESS_VERSION, ...progress });
}

/** Adds a finished round to progress: points add up, the best streak keeps the record. */
export function applyRound(progress: Progress, round: RoundResult): Progress {
  return {
    totalPoints: progress.totalPoints + round.points,
    bestStreak: Math.max(progress.bestStreak, round.bestStreak),
  };
}

export interface ProgressStore {
  load(): Progress;
  save(progress: Progress): void;
}

/** Wraps browser storage. Storage errors never reach the caller. */
export function createProgressStore(storage: StorageLike | undefined): ProgressStore {
  return {
    load() {
      try {
        return parseProgress(storage?.getItem(PROGRESS_KEY) ?? null);
      } catch {
        return { ...FRESH_PROGRESS };
      }
    },
    save(progress) {
      try {
        storage?.setItem(PROGRESS_KEY, serializeProgress(progress));
      } catch {
        // Storage disabled or full: the round still ends normally (design: Risks).
      }
    },
  };
}
