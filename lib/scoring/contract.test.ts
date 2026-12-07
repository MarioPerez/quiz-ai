import { describe, expect, it } from "vitest";
import { levelCurveViolations, scoringRuleViolations } from "./contract";
import type { LevelCurve, RoundScore, ScoringRule } from "./types";

/** One point per correct answer; streak tracked normally. */
const onePointRule: ScoringRule = {
  id: "one-point",
  score(results): RoundScore {
    let currentStreak = 0;
    let bestStreak = 0;
    const perAnswer = results.map((correct): number => {
      currentStreak = correct ? currentStreak + 1 : 0;
      bestStreak = Math.max(bestStreak, currentStreak);
      return correct ? 1 : 0;
    });
    return { perAnswer, points: perAnswer.reduce((a, b) => a + b, 0), currentStreak, bestStreak };
  },
};

/** Level n starts at 100 * (n - 1). */
const linearCurve: LevelCurve = {
  id: "linear",
  levelFor: (total) => Math.floor(Math.max(0, total) / 100) + 1,
  levelStart: (level) => 100 * (level - 1),
};

describe("scoringRuleViolations", () => {
  it("passes a valid rule", () => {
    expect(scoringRuleViolations(onePointRule)).toEqual([]);
  });

  it("reports a rule that gives negative points", () => {
    const negative: ScoringRule = {
      id: "negative",
      score(results) {
        const base = onePointRule.score(results);
        const perAnswer = results.map((c) => (c ? 1 : -1));
        return { ...base, perAnswer, points: perAnswer.reduce((a, b) => a + b, 0) };
      },
    };
    expect(scoringRuleViolations(negative).length).toBeGreaterThan(0);
  });
});

describe("levelCurveViolations", () => {
  it("passes a valid curve", () => {
    expect(levelCurveViolations(linearCurve)).toEqual([]);
  });

  it("reports a curve whose level decreases", () => {
    const decreasing: LevelCurve = {
      ...linearCurve,
      id: "decreasing",
      levelFor: (total) => (total >= 1000 ? 1 : linearCurve.levelFor(total)),
    };
    expect(levelCurveViolations(decreasing).length).toBeGreaterThan(0);
  });
});
