import "server-only";
import { normalizeText } from "@/lib/quiz/shape-check";
import { cryptoRandom, type RandomSource } from "@/lib/quiz/shuffle";
import {
  AiUnavailableError,
  type Candidate,
  type FactChecker,
  type QuestionGenerator,
} from "@/lib/quiz/types";
import type { BankReader } from "./load";
import type { BankQuestion } from "./schema";

/** Random sample of `count` items without replacement (partial Fisher-Yates). */
function sample<T>(items: T[], count: number, random: RandomSource): T[] {
  const pool = [...items];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

function toCandidate(q: BankQuestion): Candidate {
  return {
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
  };
}

/**
 * Generator and fact checker for one round, served from the local bank
 * (design decisions 3 and 4). They share the topic the generator loaded, because the
 * FactChecker port receives questions only, not the topic.
 */
export function createLocalAdapters(
  reader: BankReader,
  random: RandomSource = cryptoRandom,
): { generator: QuestionGenerator; checker: FactChecker } {
  /** Checked bank questions of the current round's topic, by normalized text. */
  let checked = new Map<string, BankQuestion>();

  const generator: QuestionGenerator = {
    async generate(topic, count, avoid) {
      const data = await reader.loadTopic(topic);
      if (!data) throw new AiUnavailableError(`"${topic}" is not a bank topic`);
      checked = new Map(
        data.questions
          .filter((q) => q.check.passed)
          .map((q) => [normalizeText(q.question), q]),
      );
      const avoided = new Set(avoid.map(normalizeText));
      const pool = [...checked.values()].filter((q) => !avoided.has(normalizeText(q.question)));
      return { status: "ok", candidates: sample(pool, count, random).map(toCandidate) };
    },
  };

  const checker: FactChecker = {
    async answer(questions) {
      return questions.map((q) => {
        const recorded = checked.get(normalizeText(q.question));
        if (!recorded || recorded.check.answer === null) return null;
        const answer = normalizeText(recorded.check.answer);
        const index = q.options.findIndex((o) => normalizeText(o) === answer);
        return index === -1 ? null : index;
      });
    },
  };

  return { generator, checker };
}
