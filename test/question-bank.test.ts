// Spec: "The bank is checked automatically for malformed questions" (add-local-question-bank).
// Runs over the real files in data/question-bank/.

import { describe, expect, it } from "vitest";
import { createBankReader } from "@/lib/bank/load";
import { dedupe } from "@/lib/quiz/dedupe";
import { ROUND_SIZE } from "@/lib/quiz/pipeline";
import { checkShape, normalizeText } from "@/lib/quiz/shape-check";

const reader = createBankReader();
const topics = await reader.listTopics();

/** Wording a time-bound topic must avoid (knowledge cutoff). */
const TIME_SENSITIVE = /\b(último|última|actual|actualmente|más reciente|latest|current|most recent)\b/i;

describe("question bank", () => {
  it("lists at least one topic, each name once", () => {
    expect(topics.length).toBeGreaterThan(0);
    expect(new Set(topics).size).toBe(topics.length);
  });

  describe.each(topics)("%s", (name) => {
    it("parses, and its topic name matches the index", async () => {
      const topic = await reader.loadTopic(name);
      expect(topic?.topic).toBe(name);
    });

    it("every question passes the shape check", async () => {
      const topic = (await reader.loadTopic(name))!;
      const failing = topic.questions.filter((q) => checkShape(q) === null).map((q) => q.question);
      expect(failing, `malformed questions in "${name}"`).toEqual([]);
    });

    it("has no duplicate questions", async () => {
      const topic = (await reader.loadTopic(name))!;
      expect(dedupe(topic.questions)).toHaveLength(topic.questions.length);
    });

    it(`has at least ${ROUND_SIZE} checked questions`, async () => {
      const topic = (await reader.loadTopic(name))!;
      expect(topic.questions.filter((q) => q.check.passed).length).toBeGreaterThanOrEqual(ROUND_SIZE);
    });

    it("every passed check answer equals the keyed option", async () => {
      const topic = (await reader.loadTopic(name))!;
      const inconsistent = topic.questions
        .filter(
          (q) =>
            q.check.passed &&
            normalizeText(q.check.answer ?? "") !== normalizeText(q.options[q.correctIndex] ?? ""),
        )
        .map((q) => q.question);
      expect(inconsistent, `check records out of step with keys in "${name}"`).toEqual([]);
    });

    it("a time-bound topic states its period and avoids latest/current wording", async () => {
      const topic = (await reader.loadTopic(name))!;
      if (topic.coverage === null) return;
      expect(name).toContain(topic.coverage);
      const offending = topic.questions
        .filter((q) => TIME_SENSITIVE.test(q.question))
        .map((q) => q.question);
      expect(offending, `time-sensitive wording in "${name}"`).toEqual([]);
    });
  });
});
