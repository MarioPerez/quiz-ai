import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { prepareRound } from "@/lib/quiz/pipeline";
import { AiUnavailableError } from "@/lib/quiz/types";
import { callClaude, REQUEST_MAX_RETRIES, REQUEST_TIMEOUT_MS } from "./claude-call";
import { ClaudeFactChecker } from "./claude-checker";
import { ClaudeQuestionGenerator } from "./claude-generator";
import { fakeParser, parsed } from "./fake-parser";

const params = { model: "claude-opus-5-5", max_tokens: 10, messages: [] };
const headers = new Headers();

describe("callClaude error mapping", () => {
  it.each([
    ["rate limit", new Anthropic.RateLimitError(429, undefined, "rate limited", headers)],
    ["API error", new Anthropic.APIError(500, undefined, "server error", headers)],
    ["connection error", new Anthropic.APIConnectionError({ message: "offline" })],
  ])("turns a %s into AiUnavailableError", async (_label, error) => {
    const parser = fakeParser(error);
    await expect(callClaude(parser, params, new AbortController().signal)).rejects.toBeInstanceOf(
      AiUnavailableError,
    );
  });

  it("rethrows an abort so the pipeline can report a timeout", async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new Anthropic.APIUserAbortError();
    const parser = fakeParser(abort);
    await expect(callClaude(parser, params, controller.signal)).rejects.toBe(abort);
  });

  it("treats a non-API SDK error (e.g. unparsable output) as unreadable", async () => {
    const parser = fakeParser(new Anthropic.AnthropicError("could not parse"));
    expect(await callClaude(parser, params, new AbortController().signal)).toEqual({
      kind: "unreadable",
    });
  });

  it("passes the deadline signal, per-request timeout and reduced retries", async () => {
    const parser = fakeParser(parsed({}));
    const signal = new AbortController().signal;
    await callClaude(parser, params, signal);
    expect(parser.calls[0].options).toEqual({
      signal,
      timeout: REQUEST_TIMEOUT_MS,
      maxRetries: REQUEST_MAX_RETRIES,
    });
  });
});

describe("adapters inside the pipeline", () => {
  const run = (generatorError?: Error, checkerError?: Error, signal = new AbortController().signal) =>
    prepareRound("Planets", {
      generator: new ClaudeQuestionGenerator(
        fakeParser(generatorError ?? parsed({ status: "ok", questions: [] })),
      ),
      checker: new ClaudeFactChecker(fakeParser(checkerError ?? parsed({ answers: [] }))),
      signal,
    });

  it("reports ai_unavailable for a rate-limited generator", async () => {
    const error = new Anthropic.RateLimitError(429, undefined, "rate limited", headers);
    expect(await run(error)).toEqual({ ok: false, outcome: "ai_unavailable" });
  });

  it("reports ai_unavailable for a connection error", async () => {
    expect(await run(new Anthropic.APIConnectionError({ message: "offline" }))).toEqual({
      ok: false,
      outcome: "ai_unavailable",
    });
  });

  it("reports timed_out when the deadline aborts the request", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run(new Anthropic.APIUserAbortError(), undefined, controller.signal)).toEqual({
      ok: false,
      outcome: "timed_out",
    });
  });
});
