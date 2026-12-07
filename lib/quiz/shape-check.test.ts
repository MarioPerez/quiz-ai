import { describe, expect, it } from "vitest";
import {
  checkShape,
  EXPLANATION_MAX_LENGTH,
  OPTION_MAX_LENGTH,
  QUESTION_MAX_LENGTH,
} from "./shape-check";

const valid = {
  question: "Which is the largest planet in the Solar System?",
  options: ["Saturn", "Jupiter", "Neptune", "Uranus"],
  correctIndex: 1,
  explanation: "Jupiter is the largest planet.",
};

describe("checkShape", () => {
  it("passes a well-formed question", () => {
    expect(checkShape(valid)).toEqual(valid);
  });

  it("discards a question with 3 options", () => {
    expect(checkShape({ ...valid, options: ["A", "B", "C"] })).toBeNull();
  });

  it("discards a question with 5 options", () => {
    expect(checkShape({ ...valid, options: ["A", "B", "C", "D", "E"] })).toBeNull();
  });

  it("discards duplicate options, ignoring case and surrounding spaces", () => {
    expect(
      checkShape({ ...valid, options: ["Paris", " paris ", "Rome", "Madrid"] }),
    ).toBeNull();
  });

  it("discards an empty option", () => {
    expect(checkShape({ ...valid, options: ["A", "  ", "C", "D"] })).toBeNull();
  });

  it("discards a question with no correct index", () => {
    const rest: Record<string, unknown> = { ...valid };
    delete rest.correctIndex;
    expect(checkShape(rest)).toBeNull();
  });

  it.each([-1, 4, 1.5, Number.NaN])("discards an out-of-range index %s", (i) => {
    expect(checkShape({ ...valid, correctIndex: i })).toBeNull();
  });

  it("discards more than one correct option (index given as a list)", () => {
    expect(checkShape({ ...valid, correctIndex: [0, 1] })).toBeNull();
  });

  it("discards an empty explanation", () => {
    expect(checkShape({ ...valid, explanation: "   " })).toBeNull();
  });

  it("discards an empty question text", () => {
    expect(checkShape({ ...valid, question: "" })).toBeNull();
  });

  it("accepts question text at the limit and discards one character over", () => {
    expect(checkShape({ ...valid, question: "q".repeat(QUESTION_MAX_LENGTH) })).not.toBeNull();
    expect(checkShape({ ...valid, question: "q".repeat(QUESTION_MAX_LENGTH + 1) })).toBeNull();
  });

  it("accepts an option at the limit and discards one character over", () => {
    const at = ["o".repeat(OPTION_MAX_LENGTH), "B", "C", "D"];
    const over = ["o".repeat(OPTION_MAX_LENGTH + 1), "B", "C", "D"];
    expect(checkShape({ ...valid, options: at })).not.toBeNull();
    expect(checkShape({ ...valid, options: over })).toBeNull();
  });

  it("accepts an explanation at the limit and discards one character over", () => {
    expect(
      checkShape({ ...valid, explanation: "e".repeat(EXPLANATION_MAX_LENGTH) }),
    ).not.toBeNull();
    expect(
      checkShape({ ...valid, explanation: "e".repeat(EXPLANATION_MAX_LENGTH + 1) }),
    ).toBeNull();
  });

  it.each([null, undefined, "text", 42, []])("discards unreadable input %s", (input) => {
    expect(checkShape(input)).toBeNull();
  });

  it("discards non-string options", () => {
    expect(checkShape({ ...valid, options: [1, 2, 3, 4] })).toBeNull();
  });
});
