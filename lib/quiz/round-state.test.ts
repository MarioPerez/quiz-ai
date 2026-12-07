import { describe, expect, it } from "vitest";
import {
  correctCount,
  initialRoundState,
  roundReducer,
  type RoundAction,
  type RoundState,
} from "./round-state";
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
