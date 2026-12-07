// Contracts for scoring and leveling (design decision 1). Rules are plain,
// deterministic code chosen by id. The AI never decides points, streaks or levels.

/** What a scoring rule computes from a round's answers. */
export interface RoundScore {
  /** Points earned by each answer, in order. Never negative. */
  perAnswer: number[];
  /** Sum of perAnswer. */
  points: number;
  /** Correct answers in a row ending with the latest answer. 0 after a wrong answer. */
  currentStreak: number;
  /** Highest currentStreak reached in the round. */
  bestStreak: number;
}

/** Turns a round's answers into points and a streak. */
export interface ScoringRule {
  readonly id: string;
  /**
   * @param results one entry per answered question, in order: true when correct.
   * Receives no question content, so a rule cannot depend on the source or the AI.
   */
  score(results: readonly boolean[]): RoundScore;
}

/** Turns total points into a level. */
export interface LevelCurve {
  readonly id: string;
  /** Level for a total; 1 for 0 points. Never decreases as the total grows. */
  levelFor(total: number): number;
  /** Total points at which a level starts (levelStart(1) = 0). */
  levelStart(level: number): number;
}

/** The player's saved progress. The level is not stored: it is derived from totalPoints. */
export interface Progress {
  totalPoints: number;
  bestStreak: number;
}

export const FRESH_PROGRESS: Progress = { totalPoints: 0, bestStreak: 0 };
