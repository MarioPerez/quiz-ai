// The active rules (design decision 1). Today they are always the defaults;
// a future administrator change will supply other ids.

import { levelCurves, scoringRules } from "./registry";
import type { LevelCurve, ScoringRule } from "./types";

export interface GameRuleIds {
  scoring: string;
  level: string;
}

export interface GameRules {
  scoring: ScoringRule;
  level: LevelCurve;
}

export const DEFAULT_GAME_RULES: GameRuleIds = { scoring: "streak-bonus", level: "growing-curve" };

/** Resolves rule ids. An unknown id falls back to the default of its kind. */
export function resolveGameRules(ids: GameRuleIds = DEFAULT_GAME_RULES): GameRules {
  const lookup = <T>(registry: Readonly<Record<string, T>>, id: string, fallback: string): T =>
    Object.hasOwn(registry, id) ? registry[id] : registry[fallback];
  return {
    scoring: lookup(scoringRules, ids.scoring, DEFAULT_GAME_RULES.scoring),
    level: lookup(levelCurves, ids.level, DEFAULT_GAME_RULES.level),
  };
}
