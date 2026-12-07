import { describe, expect, it } from "vitest";
import { scoringRuleViolations } from "./contract";
import { streakBonusRule } from "./streak-bonus";

/** "vvvx" -> [true, true, true, false] */
const parse = (pattern: string) => [...pattern].map((c) => c === "v");
const score = (pattern: string) => streakBonusRule.score(parse(pattern));

describe("streakBonusRule", () => {
  it("passes the ScoringRule contract", () => {
    expect(scoringRuleViolations(streakBonusRule)).toEqual([]);
  });

  it("gives 10 points for the first correct answer", () => {
    expect(score("v").perAnswer).toEqual([10]);
  });

  it("gives 15 points for the 3rd correct answer in a row", () => {
    expect(score("vvv").perAnswer).toEqual([10, 10, 15]);
  });

  it("keeps a flat bonus on long streaks", () => {
    expect(score("vvvvvvvv").perAnswer[7]).toBe(15);
  });

  it("gives 0 for a wrong answer and resets the streak", () => {
    const result = score("vvvvvx");
    expect(result.perAnswer[5]).toBe(0);
    expect(result.points).toBe(10 + 10 + 15 + 15 + 15);
    expect(result.currentStreak).toBe(0);
    expect(result.bestStreak).toBe(5);
  });

  it("scores a round with one early miss as 115 with best streak 6", () => {
    expect(score("vvvxvvvvvv")).toMatchObject({ points: 115, bestStreak: 6, currentStreak: 6 });
  });

  it("scores a perfect round as 140 with best streak 10", () => {
    expect(score("vvvvvvvvvv")).toMatchObject({ points: 140, bestStreak: 10 });
  });

  it("scores a round with no correct answers as 0", () => {
    expect(score("xxxxxxxxxx")).toMatchObject({ points: 0, bestStreak: 0, currentStreak: 0 });
  });

  it("scores no answers as 0", () => {
    expect(score("")).toEqual({ perAnswer: [], points: 0, currentStreak: 0, bestStreak: 0 });
  });
});
