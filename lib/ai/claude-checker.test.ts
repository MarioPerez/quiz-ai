import { describe, expect, it } from "vitest";
import { ClaudeFactChecker } from "./claude-checker";
import { fakeParser, parsed, userText } from "./fake-parser";

const signal = new AbortController().signal;

const questions = [
  { question: "Which is the largest planet?", options: ["Saturn", "Jupiter", "Neptune", "Uranus"] },
  { question: "Which planet is closest to the Sun?", options: ["Venus", "Earth", "Mercury", "Mars"] },
];

describe("ClaudeFactChecker", () => {
  it("sends only questions and options: no correct index, no explanation", async () => {
    const parser = fakeParser(parsed({ answers: [] }));
    // Even if extra fields reach the checker, they must not be sent.
    const leaky = questions.map((q) => ({ ...q, correctIndex: 1, explanation: "SECRET-EXPLANATION" }));
    await new ClaudeFactChecker(parser).answer(leaky, signal);

    const { params } = parser.calls[0];
    const sent = JSON.stringify(params.messages) + String(params.system);
    expect(sent).not.toContain("SECRET-EXPLANATION");
    expect(sent).not.toContain("correctIndex");
    const text = userText(params);
    expect(text).toContain("Which is the largest planet?");
    expect(text).toContain("1. Jupiter");
  });

  it("uses high effort", async () => {
    const parser = fakeParser(parsed({ answers: [] }));
    await new ClaudeFactChecker(parser).answer(questions, signal);
    expect(parser.calls[0].params.output_config?.effort).toBe("high");
  });

  it("maps answers back to the right questions by id, even when reordered", async () => {
    const parser = fakeParser(
      parsed({
        answers: [
          { id: 1, choice: 2 },
          { id: 0, choice: 1 },
        ],
      }),
    );
    expect(await new ClaudeFactChecker(parser).answer(questions, signal)).toEqual([1, 2]);
  });

  it("returns null for a question the checker did not answer", async () => {
    const parser = fakeParser(parsed({ answers: [{ id: 0, choice: 1 }] }));
    expect(await new ClaudeFactChecker(parser).answer(questions, signal)).toEqual([1, null]);
  });

  it("returns null for every question when the output is unreadable or refused", async () => {
    const parser = fakeParser(
      { stop_reason: "max_tokens", parsed_output: null },
      { stop_reason: "refusal", parsed_output: null },
    );
    const checker = new ClaudeFactChecker(parser);
    expect(await checker.answer(questions, signal)).toEqual([null, null]);
    expect(await checker.answer(questions, signal)).toEqual([null, null]);
  });
});
