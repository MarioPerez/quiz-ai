// Scoring rule "streak-bonus" (scoring spec): 10 points per correct answer,
// 15 once the current streak reaches 3, 0 per wrong answer.

import type { RoundScore, ScoringRule } from "./types";

export const BASE_POINTS = 10;
export const STREAK_BONUS = 5;
/** The streak length from which a correct answer earns the bonus. */
export const BONUS_FROM_STREAK = 3;

export const streakBonusRule: ScoringRule = {
  id: "streak-bonus",
  score(results: readonly boolean[]): RoundScore {
    let currentStreak = 0;
    let bestStreak = 0;
    const perAnswer = results.map((correct) => {
      if (!correct) {
        currentStreak = 0;
        return 0;
      }
      currentStreak += 1;
      bestStreak = Math.max(bestStreak, currentStreak);
      return currentStreak >= BONUS_FROM_STREAK ? BASE_POINTS + STREAK_BONUS : BASE_POINTS;
    });
    const points = perAnswer.reduce((sum, p) => sum + p, 0);
    return { perAnswer, points, currentStreak, bestStreak };
  },
};
