// Every available rule, by id (design decision 1). A later change adds a rule
// here; the round and the UI only see the rules that game-rules.ts resolves.

import { growingCurve } from "./growing-curve";
import { streakBonusRule } from "./streak-bonus";
import type { LevelCurve, ScoringRule } from "./types";

export const scoringRules: Readonly<Record<string, ScoringRule>> = {
  [streakBonusRule.id]: streakBonusRule,
};

export const levelCurves: Readonly<Record<string, LevelCurve>> = {
  [growingCurve.id]: growingCurve,
};
