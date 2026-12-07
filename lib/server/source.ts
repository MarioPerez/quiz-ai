// Spec: "Question source is chosen by server configuration" (add-local-question-bank).

export type QuestionSource = "local" | "claude";

/**
 * Reads QUIZ_AI_SOURCE (server-only: no NEXT_PUBLIC_ prefix). "claude" selects live
 * generation; anything else, or no value, selects the local bank.
 */
export function getQuestionSource(
  env: Record<string, string | undefined> = process.env,
): QuestionSource {
  return env.QUIZ_AI_SOURCE?.trim().toLowerCase() === "claude" ? "claude" : "local";
}
