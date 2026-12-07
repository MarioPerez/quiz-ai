// Test helper: a fake for `client.beta.messages.parse` that records every request.
import type { ClaudeParams, MessagesParser, ParsedResponse } from "./claude-call";

export interface FakeParser extends MessagesParser {
  calls: { params: ClaudeParams; options?: { signal?: AbortSignal } }[];
}

/** Returns the scripted responses in order; an Error in the script is thrown instead. */
export function fakeParser(...script: Array<ParsedResponse | Error>): FakeParser {
  const calls: FakeParser["calls"] = [];
  return {
    calls,
    async parse(params, options) {
      calls.push({ params, options });
      const next = script[calls.length - 1] ?? script[script.length - 1];
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

export const parsed = (output: unknown): ParsedResponse => ({
  stop_reason: "end_turn",
  parsed_output: output,
});

/** The text of the single user message sent in a recorded request. */
export function userText(params: ClaudeParams): string {
  const content = params.messages[0].content;
  if (typeof content !== "string") throw new Error("expected string content");
  return content;
}
