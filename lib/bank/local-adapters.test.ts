import { describe, expect, it } from "vitest";
import { prepareRound, ROUND_SIZE } from "@/lib/quiz/pipeline";
import { AiUnavailableError } from "@/lib/quiz/types";
import type { BankReader } from "./load";
import { createBankReader } from "./load";
import { createLocalAdapters } from "./local-adapters";
import type { BankQuestion } from "./schema";
import { bankQuestion, bankTopic, writeBank } from "./test-fixtures";

/** Deterministic random source (linear congruential), so draws are repeatable. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return s / 2 ** 32;
  };
}

function memoryReader(name: string, questions: BankQuestion[]): BankReader {
  return {
    async listTopics() {
      return [name];
    },
    async loadTopic(topic) {
      return topic === name ? bankTopic(name, questions) : null;
    },
  };
}

const bank = (count: number) => Array.from({ length: count }, (_, i) => bankQuestion(i + 1));
const signal = new AbortController().signal;

describe("LocalQuestionGenerator", () => {
  it("returns `count` distinct questions", async () => {
    const { generator } = createLocalAdapters(memoryReader("Linux", bank(24)), seeded(1));
    const result = await generator.generate("Linux", 14, [], signal);
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.candidates).toHaveLength(14);
    expect(new Set(result.candidates.map((c) => c.question)).size).toBe(14);
  });

  it("never returns questions that did not pass the build-time check", async () => {
    const questions = bank(12).map((q, i) =>
      i < 6 ? { ...q, check: { ...q.check, passed: false } } : q,
    );
    const { generator } = createLocalAdapters(memoryReader("Linux", questions), seeded(2));
    const result = await generator.generate("Linux", 14, [], signal);
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.candidates.map((c) => c.question).sort()).toEqual(
      questions.slice(6).map((q) => q.question).sort(),
    );
  });

  it("never returns a question listed in `avoid`", async () => {
    const { generator } = createLocalAdapters(memoryReader("Linux", bank(6)), seeded(3));
    const avoid = ["Bank question 1?", "  BANK QUESTION 2?  "];
    const result = await generator.generate("Linux", 10, avoid, signal);
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.candidates).toHaveLength(4);
    expect(result.candidates.map((c) => c.question)).not.toContain("Bank question 1?");
    expect(result.candidates.map((c) => c.question)).not.toContain("Bank question 2?");
  });

  it("raises AiUnavailableError for a topic that is not in the bank", async () => {
    const { generator } = createLocalAdapters(memoryReader("Linux", bank(3)));
    await expect(generator.generate("Volcanes", 14, [], signal)).rejects.toBeInstanceOf(
      AiUnavailableError,
    );
  });
});

describe("BankFactChecker", () => {
  async function servedAdapters(questions: BankQuestion[]) {
    const adapters = createLocalAdapters(memoryReader("Linux", questions), seeded(4));
    await adapters.generator.generate("Linux", questions.length, [], signal);
    return adapters;
  }

  it("returns the index of the recorded answer", async () => {
    const { checker } = await servedAdapters([bankQuestion(1)]);
    const q = bankQuestion(1);
    expect(await checker.answer([{ question: q.question, options: q.options }], signal)).toEqual([
      0,
    ]);
  });

  it("maps the recorded answer correctly when the options are reordered", async () => {
    const { checker } = await servedAdapters([bankQuestion(1)]);
    const options = ["Wrong C 1", "Wrong A 1", "Right 1", "Wrong B 1"];
    expect(await checker.answer([{ question: "Bank question 1?", options }], signal)).toEqual([2]);
  });

  it("gives null for a question that is not in the bank", async () => {
    const { checker } = await servedAdapters([bankQuestion(1)]);
    const answers = await checker.answer(
      [{ question: "Invented?", options: ["a", "b", "c", "d"] }],
      signal,
    );
    expect(answers).toEqual([null]);
  });

  it("gives null for a question whose check did not pass", async () => {
    const q = bankQuestion(1, {
      check: { method: "independent-answer", answer: "Wrong A 1", passed: false },
    });
    const { checker } = await servedAdapters([q, bankQuestion(2)]);
    expect(await checker.answer([{ question: q.question, options: q.options }], signal)).toEqual([
      null,
    ]);
  });
});

describe("pipeline with the local adapters", () => {
  it("delivers exactly 10 shuffled questions from a 24-question bank", async () => {
    const adapters = createLocalAdapters(memoryReader("Linux", bank(24)), seeded(5));
    const result = await prepareRound("Linux", { ...adapters, signal, random: seeded(6) });
    if (!result.ok) throw new Error(`expected a round, got ${result.outcome}`);
    expect(result.questions).toHaveLength(ROUND_SIZE);
    // Every key still points at the right text after the shuffle.
    for (const q of result.questions) expect(q.options[q.correctIndex]).toMatch(/^Right /);
    // The shuffle moved at least one key away from position 0.
    expect(result.questions.some((q) => q.correctIndex !== 0)).toBe(true);
  });

  it("discards a key edited by hand without updating its check record", async () => {
    const questions = bank(11);
    questions[0] = { ...questions[0], correctIndex: 1 }; // check still says "Right 1"
    const adapters = createLocalAdapters(memoryReader("Linux", questions), seeded(7));
    const result = await prepareRound("Linux", { ...adapters, signal, random: seeded(8) });
    if (!result.ok) throw new Error(`expected a round, got ${result.outcome}`);
    expect(result.questions.map((q) => q.question)).not.toContain("Bank question 1?");
  });

  it("gives not_enough_valid_questions when only 8 questions are valid", async () => {
    const adapters = createLocalAdapters(memoryReader("Linux", bank(8)), seeded(9));
    expect(await prepareRound("Linux", { ...adapters, signal })).toEqual({
      ok: false,
      outcome: "not_enough_valid_questions",
    });
  });

  it("gives ai_unavailable when the bank file is corrupted", async () => {
    const dir = await writeBank({ "linux.json": "{ broken" }, [
      { name: "Linux", file: "linux.json" },
    ]);
    const adapters = createLocalAdapters(createBankReader(dir));
    expect(await prepareRound("Linux", { ...adapters, signal })).toEqual({
      ok: false,
      outcome: "ai_unavailable",
    });
  });
});
