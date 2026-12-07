// Play-flow state machine for the browser (design decision 10). Pure: every
// rule of the quiz-round spec that is not visual lives here and is unit-tested.
//
//   idle --start--> loading(stage) --round--> playing(i, answers) --last next--> summary
//                        |
//                        +--failed--> error(outcome) --retry--> loading
//                                                     --newTopic--> idle

import type { Progress, ScoringRule } from "@/lib/scoring/types";
import type { Outcome, Question, Stage } from "./types";

/** Progress before and after the round was added, saved when the last "next" is handled. */
export interface ProgressUpdate {
  before: Progress;
  after: Progress;
}

export type RoundState =
  | { phase: "idle"; topic: string }
  | { phase: "loading"; topic: string; stage: Stage | null }
  | {
      phase: "playing";
      topic: string;
      questions: Question[];
      index: number;
      /** One entry per question: the chosen option, or null while unanswered. */
      answers: (number | null)[];
    }
  | {
      phase: "summary";
      topic: string;
      questions: Question[];
      answers: (number | null)[];
      /** Null only when the final "next" carried no progress (for example in tests). */
      progress: ProgressUpdate | null;
    }
  | { phase: "error"; topic: string; outcome: Outcome };

export type RoundAction =
  | { type: "start"; topic: string }
  | { type: "stage"; stage: Stage }
  | { type: "round"; questions: Question[] }
  | { type: "failed"; outcome: Outcome }
  | { type: "answer"; choice: number }
  | { type: "next"; progress?: ProgressUpdate }
  | { type: "retry" }
  | { type: "newTopic" }
  | { type: "playAgain" };

export const initialRoundState: RoundState = { phase: "idle", topic: "" };

/** Number of answers that match the key. Plain code, never decided by the AI. */
export function correctCount(questions: Question[], answers: (number | null)[]): number {
  return questions.filter((q, i) => answers[i] === q.correctIndex).length;
}

/** Live numbers for the round so far (design decision 3). Derived, never stored. */
export interface RoundStats {
  correct: number;
  wrong: number;
  points: number;
  currentStreak: number;
  bestStreak: number;
  /** Points earned by the latest answer, or null before the first answer. */
  lastPoints: number | null;
}

/** Results of the answered questions, in order: true when the answer matches the key. */
export function answerResults(questions: Question[], answers: (number | null)[]): boolean[] {
  return questions.flatMap((q, i) => (answers[i] === null || answers[i] === undefined ? [] : [answers[i] === q.correctIndex]));
}

export function roundStats(questions: Question[], answers: (number | null)[], rule: ScoringRule): RoundStats {
  const results = answerResults(questions, answers);
  const score = rule.score(results);
  const correct = results.filter(Boolean).length;
  return {
    correct,
    wrong: results.length - correct,
    points: score.points,
    currentStreak: score.currentStreak,
    bestStreak: score.bestStreak,
    lastPoints: score.perAnswer.length > 0 ? score.perAnswer[score.perAnswer.length - 1] : null,
  };
}

export function roundReducer(state: RoundState, action: RoundAction): RoundState {
  switch (action.type) {
    case "start":
      // Only one round at a time: ignored while a round is being prepared or played.
      if (state.phase !== "idle" && state.phase !== "error") return state;
      return { phase: "loading", topic: action.topic, stage: null };

    case "stage":
      if (state.phase !== "loading") return state;
      return { ...state, stage: action.stage };

    case "round":
      if (state.phase !== "loading") return state;
      return {
        phase: "playing",
        topic: state.topic,
        questions: action.questions,
        index: 0,
        answers: action.questions.map(() => null),
      };

    case "failed":
      if (state.phase !== "loading") return state;
      return { phase: "error", topic: state.topic, outcome: action.outcome };

    case "answer": {
      if (state.phase !== "playing") return state;
      // Locked: the first answer to a question is final.
      if (state.answers[state.index] !== null) return state;
      if (!Number.isInteger(action.choice) || action.choice < 0 || action.choice > 3) return state;
      const answers = [...state.answers];
      answers[state.index] = action.choice;
      return { ...state, answers };
    }

    case "next": {
      if (state.phase !== "playing") return state;
      // No skipping: the current question must be answered first.
      if (state.answers[state.index] === null) return state;
      if (state.index + 1 < state.questions.length) {
        return { ...state, index: state.index + 1 };
      }
      return {
        phase: "summary",
        topic: state.topic,
        questions: state.questions,
        answers: state.answers,
        progress: action.progress ?? null,
      };
    }

    case "retry":
      if (state.phase !== "error") return state;
      return { phase: "loading", topic: state.topic, stage: null };

    case "newTopic":
      if (state.phase !== "error") return state;
      return { phase: "idle", topic: state.topic };

    case "playAgain":
      if (state.phase !== "summary") return state;
      return initialRoundState;
  }
}
