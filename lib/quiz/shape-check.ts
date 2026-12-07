// Deterministic shape check. This module is the single owner of the structural rules
// in the spec "Shape check rejects malformed questions". The AI output schema is
// deliberately loose; every rule lives here.

import type { Candidate, Question } from "./types";

export const OPTION_COUNT = 4;
export const QUESTION_MAX_LENGTH = 300;
export const OPTION_MAX_LENGTH = 120;
export const EXPLANATION_MAX_LENGTH = 600;

/** Normalizes text for equality comparisons: ignores case and surrounding spaces. */
export function normalizeText(text: string): string {
  return text.trim().toLowerCase();
}

function isNonEmptyWithin(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

/**
 * Returns the candidate as a Question if it passes every structural rule, or null.
 * Accepts unknown input on purpose: AI output is untrusted.
 */
export function checkShape(candidate: unknown): Question | null {
  if (typeof candidate !== "object" || candidate === null) return null;
  const c = candidate as Partial<Candidate>;

  if (!isNonEmptyWithin(c.question, QUESTION_MAX_LENGTH)) return null;
  if (!isNonEmptyWithin(c.explanation, EXPLANATION_MAX_LENGTH)) return null;

  if (!Array.isArray(c.options) || c.options.length !== OPTION_COUNT) return null;
  if (!c.options.every((o) => isNonEmptyWithin(o, OPTION_MAX_LENGTH))) return null;
  const distinct = new Set(c.options.map(normalizeText));
  if (distinct.size !== OPTION_COUNT) return null;

  // Exactly one correct option: one integer index in range.
  if (
    typeof c.correctIndex !== "number" ||
    !Number.isInteger(c.correctIndex) ||
    c.correctIndex < 0 ||
    c.correctIndex >= OPTION_COUNT
  ) {
    return null;
  }

  return {
    question: c.question,
    options: [c.options[0], c.options[1], c.options[2], c.options[3]],
    correctIndex: c.correctIndex,
    explanation: c.explanation,
  };
}
