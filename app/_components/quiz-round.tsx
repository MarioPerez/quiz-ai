"use client";

import { useEffect, useReducer, useState, type FormEvent } from "react";
import { requestRound } from "@/lib/quiz/round-client";
import { fetchSource } from "@/lib/quiz/source-client";
import {
  correctCount,
  initialRoundState,
  roundReducer,
  type RoundAction,
  type RoundState,
} from "@/lib/quiz/round-state";
import { TOPIC_MAX_LENGTH, validateTopic } from "@/lib/quiz/topic";
import type { Outcome, SourceInfo, Stage } from "@/lib/quiz/types";

type Dispatch = (action: RoundAction) => void;

/** Which question source the server uses; loaded once when the page opens. */
type SourceState = { status: "loading" } | { status: "error" } | { status: "ready"; info: SourceInfo };

const STAGE_LABELS: Record<Stage, string> = {
  generating: "Writing questions…",
  verifying: "Checking every answer…",
  regenerating: "Replacing questions that did not pass the checks…",
};

const OUTCOME_MESSAGES: Record<Outcome, string> = {
  not_enough_valid_questions:
    "We could not prepare a reliable quiz on this topic. Try again, or choose a more specific topic.",
  ai_unavailable: "The quiz service is not available right now. Please try again.",
  timed_out: "Preparing the quiz took too long. Please try again.",
  topic_refused: "We cannot make a quiz about this topic. Please choose a different one.",
};

const button =
  "rounded-lg px-4 py-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} bg-foreground text-background hover:opacity-90`;
const secondary = `${button} border border-current hover:bg-foreground/10`;

export function QuizRound() {
  const [state, dispatch] = useReducer(roundReducer, initialRoundState);
  const [source, setSource] = useState<SourceState>({ status: "loading" });

  /** Incremented by "Try again" to fetch the source once more. */
  const [sourceAttempt, setSourceAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void fetchSource().then((result) => {
      if (active) setSource(result.ok ? { status: "ready", info: result.info } : { status: "error" });
    });
    return () => {
      active = false;
    };
  }, [sourceAttempt]);

  const start = (topic: string) => {
    dispatch({ type: "start", topic });
    void requestRound(topic, dispatch);
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Quiz AI</h1>
      <Screen
        state={state}
        source={source}
        dispatch={dispatch}
        start={start}
        retrySource={() => {
          setSource({ status: "loading" });
          setSourceAttempt((n) => n + 1);
        }}
      />
    </main>
  );
}

function Screen({
  state,
  source,
  dispatch,
  start,
  retrySource,
}: {
  state: RoundState;
  source: SourceState;
  dispatch: Dispatch;
  start: (topic: string) => void;
  retrySource: () => void;
}) {
  switch (state.phase) {
    case "idle":
      if (source.status === "loading") {
        return (
          <p className="opacity-75" aria-live="polite">
            Loading topics…
          </p>
        );
      }
      if (source.status === "error") {
        return (
          <section className="flex flex-col gap-4" role="alert">
            <p>{OUTCOME_MESSAGES.ai_unavailable}</p>
            <div>
              <button className={primary} onClick={retrySource}>
                Try again
              </button>
            </div>
          </section>
        );
      }
      return source.info.source === "local" ? (
        <TopicList topics={source.info.topics} onStart={start} />
      ) : (
        <TopicForm initialTopic={state.topic} onStart={start} />
      );
    case "loading":
      return <Loading topic={state.topic} stage={state.stage} />;
    case "playing":
      return <QuestionView state={state} dispatch={dispatch} />;
    case "summary":
      return (
        <section className="flex flex-col gap-4" aria-live="polite">
          <h2 className="text-xl font-semibold">Round complete: {state.topic}</h2>
          <p className="text-4xl font-bold">
            {correctCount(state.questions, state.answers)}/{state.questions.length} correct
          </p>
          <div>
            <button className={primary} onClick={() => dispatch({ type: "playAgain" })}>
              Play again
            </button>
          </div>
        </section>
      );
    case "error":
      return (
        <section className="flex flex-col gap-4" role="alert">
          <p>{OUTCOME_MESSAGES[state.outcome]}</p>
          <div className="flex gap-3">
            {state.outcome === "topic_refused" ? (
              <button className={primary} onClick={() => dispatch({ type: "newTopic" })}>
                Choose another topic
              </button>
            ) : (
              <>
                <button
                  className={primary}
                  onClick={() => {
                    dispatch({ type: "retry" });
                    void requestRound(state.topic, dispatch);
                  }}
                >
                  Try again
                </button>
                <button className={secondary} onClick={() => dispatch({ type: "newTopic" })}>
                  Change topic
                </button>
              </>
            )}
          </div>
        </section>
      );
  }
}

function TopicForm({
  initialTopic,
  onStart,
}: {
  initialTopic: string;
  onStart: (topic: string) => void;
}) {
  const [topic, setTopic] = useState(initialTopic);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateTopic(topic);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onStart(result.topic);
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={submit} noValidate>
      <label htmlFor="topic" className="text-lg">
        What should the quiz be about?
      </label>
      <input
        id="topic"
        className="rounded-lg border border-current bg-transparent px-3 py-2"
        value={topic}
        maxLength={TOPIC_MAX_LENGTH + 20}
        placeholder="e.g. Sistema Solar, The French Revolution, JavaScript promises"
        onChange={(e) => {
          setTopic(e.target.value);
          setError(null);
        }}
        aria-invalid={error !== null}
        aria-describedby={error ? "topic-error" : undefined}
      />
      {error && (
        <p id="topic-error" className="text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div>
        <button type="submit" className={primary}>
          Start quiz
        </button>
      </div>
    </form>
  );
}

/** Local mode: the player picks one of the bank topics (no free text). */
function TopicList({ topics, onStart }: { topics: string[]; onStart: (topic: string) => void }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg">Choose a topic</h2>
      <ul className="flex flex-col gap-2">
        {topics.map((topic) => (
          <li key={topic}>
            <button
              className="w-full rounded-lg border border-current px-4 py-3 text-left transition-colors hover:bg-foreground/10"
              onClick={() => onStart(topic)}
            >
              {topic}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Loading({ topic, stage }: { topic: string; stage: Stage | null }) {
  return (
    <section className="flex flex-col gap-3" aria-live="polite" aria-busy="true">
      <p className="text-lg">Preparing your quiz about “{topic}”.</p>
      <p className="opacity-75">{stage ? STAGE_LABELS[stage] : "Starting…"}</p>
      <button className={primary} disabled>
        Start quiz
      </button>
    </section>
  );
}

function QuestionView({
  state,
  dispatch,
}: {
  state: Extract<RoundState, { phase: "playing" }>;
  dispatch: Dispatch;
}) {
  const question = state.questions[state.index];
  const chosen = state.answers[state.index];
  const answered = chosen !== null;
  const isLast = state.index === state.questions.length - 1;

  const optionClass = (i: number) => {
    const base = "w-full rounded-lg border px-4 py-3 text-left transition-colors";
    if (!answered) return `${base} border-current hover:bg-foreground/10`;
    if (i === question.correctIndex)
      return `${base} border-green-600 bg-green-600/15 font-semibold`;
    if (i === chosen) return `${base} border-red-600 bg-red-600/15`;
    return `${base} border-current opacity-60`;
  };

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm opacity-75">
        Question {state.index + 1} of {state.questions.length}
      </p>
      <h2 className="text-xl font-semibold">{question.question}</h2>
      <ul className="flex flex-col gap-2">
        {question.options.map((option, i) => (
          <li key={i}>
            <button
              className={optionClass(i)}
              disabled={answered}
              onClick={() => dispatch({ type: "answer", choice: i })}
            >
              {option}
              {answered && i === question.correctIndex && " ✓"}
              {answered && i === chosen && i !== question.correctIndex && " ✗"}
            </button>
          </li>
        ))}
      </ul>
      {answered && (
        <div className="flex flex-col gap-3" aria-live="polite">
          <p className="font-semibold">
            {chosen === question.correctIndex ? "Correct!" : "Incorrect."}
          </p>
          <p>{question.explanation}</p>
          <div>
            <button className={primary} onClick={() => dispatch({ type: "next" })}>
              {isLast ? "See results" : "Next"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
