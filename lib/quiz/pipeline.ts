// Generation pipeline: generate -> shape check -> dedupe -> fact check -> (regenerate once)
// -> shuffle -> exactly 10 questions, or one failure outcome.
// Pure orchestration: the AI is reached only through the QuestionGenerator and
// FactChecker interfaces, so every spec scenario can be tested with fakes.

import { dedupe } from "./dedupe";
import { checkShape } from "./shape-check";
import { cryptoRandom, shuffleOptions, type RandomSource } from "./shuffle";
import {
  AiUnavailableError,
  type FactChecker,
  type Outcome,
  type Question,
  type QuestionGenerator,
  type Stage,
} from "./types";

export const ROUND_SIZE = 10;
/** Candidates requested on the first call; extra to absorb normal rejections. */
export const INITIAL_CANDIDATES = 14;

/** Candidates requested in the single regeneration pass. */
export function regenerationCount(missing: number): number {
  return Math.max(4, 2 * missing);
}

export interface PipelineDeps {
  generator: QuestionGenerator;
  checker: FactChecker;
  /** Aborted when the overall deadline passes. */
  signal: AbortSignal;
  onStage?: (stage: Stage) => void;
  random?: RandomSource;
}

export type PipelineResult =
  | { ok: true; questions: Question[] }
  | { ok: false; outcome: Outcome };

/** Internal signal that the AI declined the topic. */
class TopicRefused extends Error {}

export async function prepareRound(topic: string, deps: PipelineDeps): Promise<PipelineResult> {
  const { generator, checker, signal, onStage = () => {}, random = cryptoRandom } = deps;

  /** Generates candidates and returns those that pass the shape check and are not repeats. */
  async function generateValid(count: number, kept: Question[]): Promise<Question[]> {
    const keptTexts = kept.map((q) => q.question);
    const result = await generator.generate(topic, count, keptTexts, signal);
    if (result.status === "declined") throw new TopicRefused();
    const shaped = result.candidates
      .map(checkShape)
      .filter((q): q is Question => q !== null);
    return dedupe(shaped, keptTexts);
  }

  /** Keeps only questions whose independent answer matches the key. */
  async function verify(questions: Question[]): Promise<Question[]> {
    if (questions.length === 0) return [];
    const answers = await checker.answer(
      questions.map((q) => ({ question: q.question, options: [...q.options] })),
      signal,
    );
    return questions.filter((q, i) => answers[i] === q.correctIndex);
  }

  try {
    if (signal.aborted) return { ok: false, outcome: "timed_out" };

    onStage("generating");
    const first = await generateValid(INITIAL_CANDIDATES, []);

    onStage("verifying");
    let kept = await verify(first);

    if (kept.length < ROUND_SIZE) {
      onStage("regenerating");
      const replacements = await generateValid(regenerationCount(ROUND_SIZE - kept.length), kept);
      kept = kept.concat(await verify(replacements));
    }

    if (kept.length < ROUND_SIZE) {
      return { ok: false, outcome: "not_enough_valid_questions" };
    }

    const questions = kept.slice(0, ROUND_SIZE).map((q) => shuffleOptions(q, random));
    return { ok: true, questions };
  } catch (error) {
    if (signal.aborted) return { ok: false, outcome: "timed_out" };
    if (error instanceof TopicRefused) return { ok: false, outcome: "topic_refused" };
    if (error instanceof AiUnavailableError) return { ok: false, outcome: "ai_unavailable" };
    // Anything unexpected is reported as unavailable rather than crashing the round.
    return { ok: false, outcome: "ai_unavailable" };
  }
}
