// Invariants every ScoringRule and LevelCurve must hold (design decision 2).
// Each check returns the list of violations: empty means the rule passes.
// Any rule added later runs the same checks in its own test file.

import { nextCorrectPoints } from "./next-correct-points";
import type { LevelCurve, ScoringRule } from "./types";

/** Answer sequences that exercise starts, streaks, resets and long runs. */
const SAMPLE_RESULTS: boolean[][] = [
  [],
  [true],
  [false],
  [true, true, true, false, true, true, true, true, true, true],
  [false, true, false, true, true, false, true, true, true, true],
  Array(10).fill(true),
  Array(10).fill(false),
  Array(25).fill(true),
];

export function scoringRuleViolations(rule: ScoringRule): string[] {
  const violations: string[] = [];
  for (const results of SAMPLE_RESULTS) {
    const label = `[${results.map((r) => (r ? "v" : "x")).join("")}]`;
    const score = rule.score(results);

    if (score.perAnswer.length !== results.length) {
      violations.push(`${label}: perAnswer has ${score.perAnswer.length} entries, expected ${results.length}`);
    }
    if (score.perAnswer.some((p) => !Number.isFinite(p) || p < 0)) {
      violations.push(`${label}: an answer earned negative or non-finite points`);
    }
    const sum = score.perAnswer.reduce((a, b) => a + b, 0);
    if (score.points !== sum) {
      violations.push(`${label}: points ${score.points} is not the sum of perAnswer ${sum}`);
    }
    results.forEach((correct, i) => {
      if (!correct && score.perAnswer[i] !== 0) {
        violations.push(`${label}: wrong answer ${i + 1} earned ${score.perAnswer[i]} points`);
      }
    });
    if (results.length > 0 && !results[results.length - 1] && score.currentStreak !== 0) {
      violations.push(`${label}: streak is ${score.currentStreak} after a wrong answer`);
    }
    if (score.bestStreak < score.currentStreak) {
      violations.push(`${label}: bestStreak ${score.bestStreak} is below currentStreak ${score.currentStreak}`);
    }
    // Scoring a prefix must give the same leading points: the running display
    // during the round has to agree with the summary.
    for (let n = 0; n < results.length; n++) {
      const prefix = rule.score(results.slice(0, n));
      if (prefix.perAnswer.some((p, i) => p !== score.perAnswer[i])) {
        violations.push(`${label}: scoring the first ${n} answers changes earlier points`);
        break;
      }
    }
    // The announced value of the next correct answer must never be negative and
    // must be what a correct answer then earns (streak messages rely on it).
    for (let n = 0; n < results.length; n++) {
      const next = nextCorrectPoints(rule, results.slice(0, n));
      if (!Number.isFinite(next) || next < 0) {
        violations.push(`${label}: next correct answer after ${n} answers is worth ${next}`);
        break;
      }
      if (results[n] && score.perAnswer[n] !== next) {
        violations.push(`${label}: answer ${n + 1} earned ${score.perAnswer[n]}, but ${next} was announced`);
        break;
      }
    }
  }
  return violations;
}

export function levelCurveViolations(curve: LevelCurve, levelsToCheck = 20): string[] {
  const violations: string[] = [];
  if (curve.levelFor(0) !== 1) violations.push(`levelFor(0) is ${curve.levelFor(0)}, expected 1`);
  if (curve.levelStart(1) !== 0) violations.push(`levelStart(1) is ${curve.levelStart(1)}, expected 0`);

  for (let n = 1; n <= levelsToCheck; n++) {
    const start = curve.levelStart(n);
    const next = curve.levelStart(n + 1);
    if (!(next > start)) violations.push(`levelStart(${n + 1}) ${next} is not above levelStart(${n}) ${start}`);
    if (curve.levelFor(start) !== n) violations.push(`levelFor(${start}) is ${curve.levelFor(start)}, expected ${n}`);
    if (curve.levelFor(next - 1) !== n) {
      violations.push(`levelFor(${next - 1}) is ${curve.levelFor(next - 1)}, expected ${n}`);
    }
  }

  let previous = curve.levelFor(0);
  const top = curve.levelStart(levelsToCheck + 1);
  for (let total = 1; total <= top; total += 7) {
    const level = curve.levelFor(total);
    if (level < previous) {
      violations.push(`level decreases from ${previous} to ${level} at ${total} points`);
      break;
    }
    previous = level;
  }
  return violations;
}
