import { describe, expect, it } from "vitest";
import { getQuestionSource } from "./source";

describe("getQuestionSource", () => {
  it("uses the local bank when the setting is not set", () => {
    expect(getQuestionSource({})).toBe("local");
  });

  it("uses live generation for `claude`", () => {
    expect(getQuestionSource({ QUIZ_AI_SOURCE: "claude" })).toBe("claude");
    expect(getQuestionSource({ QUIZ_AI_SOURCE: " Claude " })).toBe("claude");
  });

  it("uses the local bank for `local`", () => {
    expect(getQuestionSource({ QUIZ_AI_SOURCE: "local" })).toBe("local");
  });

  it("falls back to the local bank for an unknown value", () => {
    expect(getQuestionSource({ QUIZ_AI_SOURCE: "openai" })).toBe("local");
  });
});
