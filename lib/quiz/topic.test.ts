import { describe, expect, it } from "vitest";
import { validateTopic } from "./topic";

describe("validateTopic", () => {
  it("accepts a valid topic and trims surrounding whitespace", () => {
    expect(validateTopic("  Roman history  ")).toEqual({
      ok: true,
      topic: "Roman history",
    });
  });

  it("rejects an empty topic", () => {
    const result = validateTopic("");
    expect(result.ok).toBe(false);
  });

  it("rejects a topic made only of spaces, asking for a topic", () => {
    const result = validateTopic("     ");
    expect(result).toEqual({ ok: false, error: "Please enter a topic." });
  });

  it("rejects a 1-character topic", () => {
    expect(validateTopic("x").ok).toBe(false);
  });

  it("accepts a topic of exactly 2 characters", () => {
    expect(validateTopic("AI").ok).toBe(true);
  });

  it("accepts a topic of exactly 100 characters", () => {
    expect(validateTopic("a".repeat(100)).ok).toBe(true);
  });

  it("rejects a topic of 101 characters, stating the limit", () => {
    const result = validateTopic("a".repeat(101));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("100");
  });

  it("measures the length after trimming", () => {
    expect(validateTopic(`  ${"a".repeat(100)}  `).ok).toBe(true);
  });
});
