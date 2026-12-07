// Shared types for the quiz round. See openspec/changes/add-quiz-round/design.md.

/** A question as the AI produced it, before any validation. Fields may be wrong or missing. */
export interface Candidate {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/** A question that passed the shape check and the fact check and can be shown to the player. */
export interface Question {
  question: string;
  /** Exactly 4 options. */
  options: [string, string, string, string];
  /** Position of the correct option, 0-3, decided by the system (see shuffle.ts). */
  correctIndex: number;
  explanation: string;
}

/** Why preparing a round failed. Every failed generation ends in exactly one of these. */
export type Outcome =
  | "not_enough_valid_questions"
  | "ai_unavailable"
  | "timed_out"
  | "topic_refused";

/** Progress stages shown on the loading screen. */
export type Stage = "generating" | "verifying" | "regenerating";

/** Events streamed by POST /api/round, one JSON object per line. */
export type RoundEvent =
  | { type: "stage"; stage: Stage }
  | { type: "round"; questions: Question[] }
  | { type: "failed"; outcome: Outcome };

/** What the generator returns: candidates, or a decline of the topic. */
export type GenerationResult =
  | { status: "ok"; candidates: Candidate[] }
  | { status: "declined" };

/** Produces candidate questions about a topic. Implemented by the Claude adapter, faked in tests. */
export interface QuestionGenerator {
  generate(
    topic: string,
    count: number,
    avoid: string[],
    signal: AbortSignal,
  ): Promise<GenerationResult>;
}

/** A question as the fact checker sees it: no correct index, no explanation. */
export interface UnkeyedQuestion {
  question: string;
  options: string[];
}

/**
 * Answers questions independently, without seeing the keys.
 * Returns one entry per input question, in the same order: the chosen option index,
 * or null when the checker gave no usable answer for that question.
 */
export interface FactChecker {
  answer(
    questions: UnkeyedQuestion[],
    signal: AbortSignal,
  ): Promise<(number | null)[]>;
}

/**
 * Thrown by adapters when the AI service cannot be used (error, rate limit, connection).
 * The pipeline maps it to the "ai_unavailable" outcome.
 */
export class AiUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AiUnavailableError";
  }
}

/** What GET /api/source returns: the active question source and, in local mode, the bank topics. */
export type SourceInfo = { source: "local"; topics: string[] } | { source: "claude" };
