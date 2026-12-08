import { describe, expect, it } from "vitest";
import { streakBonusRule } from "@/lib/scoring/streak-bonus";
import {
  correctCount,
  initialRoundState,
  roundReducer,
  roundStats,
  streakNotice,
  type RoundAction,
  type RoundState,
} from "./round-state";
import type { ScoringRule } from "@/lib/scoring/types";
import type { Question } from "./types";

const questions: Question[] = Array.from({ length: 10 }, (_, i) => ({
  question: `Question ${i + 1}?`,
  options: ["A", "B", "C", "D"],
  correctIndex: i % 4,
  explanation: `Explanation ${i + 1}.`,
}));

function run(actions: RoundAction[], from: RoundState = initialRoundState): RoundState {
  return actions.reduce(roundReducer, from);
}

const playing = () => run([{ type: "start", topic: "Volcanoes" }, { type: "round", questions }]);

describe("roundReducer", () => {
  it("starts loading for the topic", () => {
    expect(run([{ type: "start", topic: "Volcanoes" }])).toEqual({
      phase: "loading",
      topic: "Volcanoes",
      stage: null,
    });
  });

  it("ignores a second start while loading", () => {
    const loading = run([{ type: "start", topic: "Volcanoes" }]);
    expect(roundReducer(loading, { type: "start", topic: "Other" })).toBe(loading);
  });

  it("records the current stage while loading", () => {
    const state = run([
      { type: "start", topic: "Volcanoes" },
      { type: "stage", stage: "verifying" },
    ]);
    expect(state).toMatchObject({ phase: "loading", stage: "verifying" });
  });

  it("shows question 1 of 10 unanswered when the round arrives", () => {
    const state = playing();
    expect(state).toMatchObject({ phase: "playing", index: 0 });
    if (state.phase === "playing") {
      expect(state.questions).toHaveLength(10);
      expect(state.answers[0]).toBeNull();
    }
  });

  it("locks a question once answered", () => {
    const state = run([{ type: "answer", choice: 2 }], playing());
    expect(state).toMatchObject({ answers: [2, ...Array(9).fill(null)] });
  });

  it("ignores a second answer to the same question", () => {
    const answered = run([{ type: "answer", choice: 2 }], playing());
    expect(roundReducer(answered, { type: "answer", choice: 1 })).toBe(answered);
  });

  it("ignores next before the question is answered", () => {
    const state = playing();
    expect(roundReducer(state, { type: "next" })).toBe(state);
  });

  it("advances to the next question after answering", () => {
    const state = run(
      [
        { type: "answer", choice: 0 },
        { type: "next" },
      ],
      playing(),
    );
    expect(state).toMatchObject({ phase: "playing", index: 1 });
  });

  it("reaches the summary on the 10th next", () => {
    let state = playing();
    for (let i = 0; i < 10; i++) {
      state = run([{ type: "answer", choice: 0 }, { type: "next" }], state);
      expect(state.phase).toBe(i < 9 ? "playing" : "summary");
    }
  });

  it("counts correct answers for the summary (7 of 10)", () => {
    let state = playing();
    questions.forEach((q, i) => {
      const choice = i < 7 ? q.correctIndex : (q.correctIndex + 1) % 4;
      state = run([{ type: "answer", choice }, { type: "next" }], state);
    });
    expect(state.phase).toBe("summary");
    if (state.phase === "summary") {
      expect(correctCount(state.questions, state.answers)).toBe(7);
    }
  });

  it("moves to the error state with the outcome when preparation fails", () => {
    const state = run([
      { type: "start", topic: "Volcanoes" },
      { type: "failed", outcome: "not_enough_valid_questions" },
    ]);
    expect(state).toEqual({
      phase: "error",
      topic: "Volcanoes",
      outcome: "not_enough_valid_questions",
    });
  });

  it("retry restarts loading with the same topic", () => {
    const state = run([
      { type: "start", topic: "Volcanoes" },
      { type: "failed", outcome: "timed_out" },
      { type: "retry" },
    ]);
    expect(state).toEqual({ phase: "loading", topic: "Volcanoes", stage: null });
  });

  it("newTopic after topic_refused returns to the topic field", () => {
    const state = run([
      { type: "start", topic: "Bad topic" },
      { type: "failed", outcome: "topic_refused" },
      { type: "newTopic" },
    ]);
    expect(state.phase).toBe("idle");
  });

  it("playAgain from the summary returns to an empty topic field", () => {
    let state = playing();
    for (let i = 0; i < 10; i++) state = run([{ type: "answer", choice: 0 }, { type: "next" }], state);
    expect(roundReducer(state, { type: "playAgain" })).toEqual(initialRoundState);
  });

  it("ignores round and stage events that arrive outside loading", () => {
    const state = playing();
    expect(roundReducer(state, { type: "round", questions })).toBe(state);
    expect(roundReducer(state, { type: "stage", stage: "generating" })).toBe(state);
    expect(roundReducer(state, { type: "failed", outcome: "timed_out" })).toBe(state);
  });

  it("ignores an out-of-range choice", () => {
    const state = playing();
    expect(roundReducer(state, { type: "answer", choice: 4 })).toBe(state);
  });
});

describe("roundStats", () => {
  const right = (i: number) => questions[i].correctIndex;
  const wrongChoice = (i: number) => (questions[i].correctIndex + 1) % 4;
  const answersFrom = (pattern: string) =>
    questions.map((_, i) => (i < pattern.length ? (pattern[i] === "v" ? right(i) : wrongChoice(i)) : null));

  it("is all zero at round start", () => {
    expect(roundStats(questions, answersFrom(""), streakBonusRule)).toEqual({
      correct: 0,
      wrong: 0,
      points: 0,
      currentStreak: 0,
      bestStreak: 0,
      lastPoints: null,
    });
  });

  it("gives 4 correct, 1 wrong, 50 points, streak 0 after vvvvx", () => {
    expect(roundStats(questions, answersFrom("vvvvx"), streakBonusRule)).toEqual({
      correct: 4,
      wrong: 1,
      points: 50,
      currentStreak: 0,
      bestStreak: 4,
      lastPoints: 0,
    });
  });

  it("shows +15 for the 3rd correct answer in a row", () => {
    expect(roundStats(questions, answersFrom("vvv"), streakBonusRule)).toMatchObject({
      points: 35,
      currentStreak: 3,
      lastPoints: 15,
    });
  });

  it("keeps correct + wrong equal to the answered count", () => {
    const pattern = "vxvvxvvvxv";
    for (let n = 0; n <= pattern.length; n++) {
      const stats = roundStats(questions, answersFrom(pattern.slice(0, n)), streakBonusRule);
      expect(stats.correct + stats.wrong).toBe(n);
    }
  });
});

describe("summary progress", () => {
  const before = { totalPoints: 200, bestStreak: 4 };
  const after = { totalPoints: 315, bestStreak: 6 };
  const toLastQuestion = () => {
    let state = playing();
    for (let i = 0; i < 9; i++) state = run([{ type: "answer", choice: 0 }, { type: "next" }], state);
    return run([{ type: "answer", choice: 0 }], state);
  };

  it("carries the progress update into the summary", () => {
    const state = roundReducer(toLastQuestion(), { type: "next", progress: { before, after } });
    expect(state).toMatchObject({ phase: "summary", progress: { before, after } });
  });

  it("has no progress when the final next carries none", () => {
    expect(roundReducer(toLastQuestion(), { type: "next" })).toMatchObject({ phase: "summary", progress: null });
  });

  it("ignores progress on a non-final next", () => {
    const state = run([{ type: "answer", choice: 0 }, { type: "next", progress: { before, after } }], playing());
    expect(state).toMatchObject({ phase: "playing", index: 1 });
    expect(state).not.toHaveProperty("progress");
  });

  it("still ignores a next with progress before answering", () => {
    const state = playing();
    expect(roundReducer(state, { type: "next", progress: { before, after } })).toBe(state);
  });
});

describe("streakNotice", () => {
  const parse = (pattern: string) => [...pattern].map((c) => c === "v");
  const notice = (pattern: string, isLastQuestion = false) =>
    streakNotice(parse(pattern), streakBonusRule, isLastQuestion);

  it("announces the bonus on the 3rd correct answer in a row", () => {
    expect(notice("vvv")).toEqual({ kind: "gained", points: 15 });
  });

  it("stays quiet while the bonus is kept", () => {
    expect(notice("vvvv")).toBeNull();
  });

  it("stays quiet on a correct answer without a bonus", () => {
    expect(notice("v")).toBeNull();
    expect(notice("vv")).toBeNull();
    expect(notice("vvvxv")).toBeNull();
  });

  it("announces the loss when a wrong answer ends a bonus streak", () => {
    expect(notice("vvvvx")).toEqual({ kind: "lost", nextPoints: 10 });
  });

  it("stays quiet when a streak without a bonus breaks", () => {
    expect(notice("vvx")).toBeNull();
    expect(notice("x")).toBeNull();
    expect(notice("vvvvxx")).toBeNull();
  });

  it("hides the loss on the last question", () => {
    expect(notice("vvvvvvvvvx", true)).toBeNull();
  });

  it("announces the bonus on the last question", () => {
    expect(notice("vvvvvvxvvv", true)).toEqual({ kind: "gained", points: 15 });
  });

  it("announces the bonus again after it was lost", () => {
    expect(notice("vvvxvvv")).toEqual({ kind: "gained", points: 15 });
  });

  it("is silent before any answer", () => {
    expect(notice("")).toBeNull();
  });

  it("takes its values from the rule only", () => {
    // Fake rule: 5 points, 20 from the 2nd correct answer in a row.
    const earlyBonus: ScoringRule = {
      id: "early-bonus",
      score(results) {
        let streak = 0;
        let best = 0;
        const perAnswer = results.map((correct): number => {
          streak = correct ? streak + 1 : 0;
          best = Math.max(best, streak);
          return correct ? (streak >= 2 ? 20 : 5) : 0;
        });
        return { perAnswer, points: perAnswer.reduce((a, b) => a + b, 0), currentStreak: streak, bestStreak: best };
      },
    };
    expect(streakNotice(parse("vv"), earlyBonus, false)).toEqual({ kind: "gained", points: 20 });
    expect(streakNotice(parse("vvx"), earlyBonus, false)).toEqual({ kind: "lost", nextPoints: 5 });
  });
});
