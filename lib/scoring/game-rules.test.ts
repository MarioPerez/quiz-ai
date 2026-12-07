import { describe, expect, it } from "vitest";
import { DEFAULT_GAME_RULES, resolveGameRules } from "./game-rules";

describe("resolveGameRules", () => {
  it("resolves the default ids", () => {
    const rules = resolveGameRules(DEFAULT_GAME_RULES);
    expect(rules.scoring.id).toBe("streak-bonus");
    expect(rules.level.id).toBe("growing-curve");
  });

  it("uses the defaults when called without ids", () => {
    expect(resolveGameRules().scoring.id).toBe("streak-bonus");
  });

  it("falls back to the default of each kind for unknown ids", () => {
    const rules = resolveGameRules({ scoring: "no-such-rule", level: "toString" });
    expect(rules.scoring.id).toBe("streak-bonus");
    expect(rules.level.id).toBe("growing-curve");
  });
});
