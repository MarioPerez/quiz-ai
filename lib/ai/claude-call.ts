import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { AiUnavailableError } from "@/lib/quiz/types";

/** Model for both calls (design decision 7). */
export const CLAUDE_MODEL = "claude-opus-5-5";

/** Beta that enables the server-side refusal fallback (design decision 7). */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Per-request limits that keep SDK retries inside the 60-second round deadline. */
export const REQUEST_TIMEOUT_MS = 45_000;
export const REQUEST_MAX_RETRIES = 1;

/** What the adapters need from a parsed Claude response. */
export interface ParsedResponse {
  stop_reason: string | null;
  parsed_output: unknown;
}

/**
 * The single SDK method the adapters call (`client.beta.messages.parse`).
 * A narrow interface so unit tests can inject a fake without the network.
 */
export type ClaudeParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

export interface MessagesParser {
  parse(
    params: ClaudeParams,
    options?: { signal?: AbortSignal; timeout?: number; maxRetries?: number },
  ): PromiseLike<ParsedResponse>;
}

/** Result of one call: the parsed output, a refusal, or unreadable output. */
export type CallResult =
  | { kind: "parsed"; output: unknown }
  | { kind: "refused" }
  | { kind: "unreadable" };

/**
 * Calls Claude and maps the outcome:
 * - a deadline abort is rethrown untouched (the pipeline reports "timed_out");
 * - SDK API and connection errors become AiUnavailableError ("ai_unavailable");
 * - other SDK errors (e.g. output that does not parse) count as unreadable output;
 * - stop_reason "refusal" (after any server-side fallback) is a refusal.
 */
export async function callClaude(
  parser: MessagesParser,
  params: ClaudeParams,
  signal: AbortSignal,
): Promise<CallResult> {
  let response: ParsedResponse;
  try {
    response = await parser.parse(params, {
      signal,
      timeout: REQUEST_TIMEOUT_MS,
      maxRetries: REQUEST_MAX_RETRIES,
    });
  } catch (error) {
    if (signal.aborted || error instanceof Anthropic.APIUserAbortError) throw error;
    if (error instanceof Anthropic.APIError) {
      // Server-side diagnosis (design decision 13): the error's class, status and message only.
      console.error("[claude-call]", error.constructor.name, error.status, error.message);
      throw new AiUnavailableError("Claude request failed", { cause: error });
    }
    if (error instanceof Anthropic.AnthropicError) return { kind: "unreadable" };
    throw error;
  }

  if (response.stop_reason === "refusal") return { kind: "refused" };
  if (response.parsed_output === null || response.parsed_output === undefined) {
    return { kind: "unreadable" };
  }
  return { kind: "parsed", output: response.parsed_output };
}
