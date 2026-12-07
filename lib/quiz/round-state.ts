// Play-flow state machine for the browser (design decision 10). Pure: every
// rule of the quiz-round spec that is not visual lives here and is unit-tested.
//
//   idle --start--> loading(stage) --round--> playing(i, answers) --last next--> summary
//                        |
//                        +--failed--> error(outcome) --retry--> loading
//                                                     --newTopic--> idle

import type { Outcome, Question, Stage } from "./types";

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
  | { phase: "summary"; topic: string; questions: Question[]; answers: (number | null)[] }
  | { phase: "error"; topic: string; outcome: Outcome };

export type RoundAction =
  | { type: "start"; topic: string }
  | { type: "stage"; stage: Stage }
  | { type: "round"; questions: Question[] }
  | { type: "failed"; outcome: Outcome }
  | { type: "answer"; choice: number }
  | { type: "next" }
  | { type: "retry" }
  | { type: "newTopic" }
  | { type: "playAgain" };

export const initialRoundState: RoundState = { phase: "idle", topic: "" };

/** Number of answers that match the key. Plain code, never decided by the AI. */
export function correctCount(questions: Question[], answers: (number | null)[]): number {
  return questions.filter((q, i) => answers[i] === q.correctIndex).length;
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
