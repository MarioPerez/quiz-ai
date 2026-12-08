import { describe, expect, it } from "vitest";
import { nextCorrectPoints } from "./next-correct-points";
import { streakBonusRule } from "./streak-bonus";

const parse = (pattern: string) => [...pattern].map((c) => c === "v");

describe("nextCorrectPoints with the streak-bonus rule", () => {
  it.each([
    ["", 10],
    ["v", 10],
    ["vv", 15],
    ["vvv", 15],
    ["vvvvx", 10],
    ["vvvxvv", 15],
  ])("after [%s] the next correct answer is worth %i", (pattern, expected) => {
    expect(nextCorrectPoints(streakBonusRule, parse(pattern))).toBe(expected);
  });
});
