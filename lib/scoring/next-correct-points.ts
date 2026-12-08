// The value of the next correct answer (scoring spec, design decision 1).
// It asks the rule itself by scoring one more correct answer, so the rule stays
// the single source of truth. The contract's prefix check guarantees this equals
// what the answer really earns.

import type { ScoringRule } from "./types";

/** Points the next answer would earn if it were correct, given the answers so far. */
export function nextCorrectPoints(rule: ScoringRule, results: readonly boolean[]): number {
  const { perAnswer } = rule.score([...results, true]);
  return perAnswer[perAnswer.length - 1] ?? 0;
}
