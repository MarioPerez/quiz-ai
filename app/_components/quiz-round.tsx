"use client";

import { useEffect, useReducer, useState, type FormEvent } from "react";
import { requestRound } from "@/lib/quiz/round-client";
import { fetchSource } from "@/lib/quiz/source-client";
import {
  correctCount,
  initialRoundState,
  roundReducer,
  answerResults,
  roundStats,
  streakNotice,
  type StreakNotice,
  type RoundAction,
  type RoundState,
} from "@/lib/quiz/round-state";
import { DEFAULT_GAME_RULES, resolveGameRules } from "@/lib/scoring/game-rules";
import { applyRound, createProgressStore, type StorageLike } from "@/lib/scoring/progress";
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

/** The active scoring rule and level curve. Always the defaults until an admin change lets them be chosen. */
const rules = resolveGameRules(DEFAULT_GAME_RULES);

/** Browser storage, or undefined where it is blocked (reading localStorage can throw). */
function browserStorage(): StorageLike | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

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
      return <Summary state={state} dispatch={dispatch} />;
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
  const stats = roundStats(state.questions, state.answers, rules.scoring);
  const notice = answered ? streakNotice(answerResults(state.questions, state.answers), rules.scoring, isLast) : null;

  const next = () => {
    if (!isLast) {
      dispatch({ type: "next" });
      return;
    }
    // Progress is saved here, once per click, never in an effect (design decision 4).
    const store = createProgressStore(browserStorage());
    const before = store.load();
    const after = applyRound(before, { points: stats.points, bestStreak: stats.bestStreak });
    store.save(after);
    dispatch({ type: "next", progress: { before, after } });
  };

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
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p className="opacity-75">
          Question {state.index + 1} of {state.questions.length}
        </p>
        <p aria-label="Round stats" className="flex gap-3 tabular-nums">
          <span>Correct: {stats.correct}</span>
          <span>Wrong: {stats.wrong}</span>
          <span>Points: {stats.points}</span>
          <span>Streak: {stats.currentStreak}</span>
        </p>
      </div>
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
            {chosen === question.correctIndex ? "Correct!" : "Incorrect."}{" "}
            <span className="tabular-nums">+{stats.lastPoints ?? 0}</span>
          </p>
          {notice && <p className="font-semibold text-amber-600 dark:text-amber-400">{streakMessage(notice)}</p>}
          <p>{question.explanation}</p>
          <div>
            <button className={primary} onClick={next}>
              {isLast ? "See results" : "Next"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Summary({
  state,
  dispatch,
}: {
  state: Extract<RoundState, { phase: "summary" }>;
  dispatch: Dispatch;
}) {
  const stats = roundStats(state.questions, state.answers, rules.scoring);
  const progress = state.progress;

  return (
    <section className="flex flex-col gap-4" aria-live="polite">
      <h2 className="text-xl font-semibold">Round complete: {state.topic}</h2>
      <p className="text-4xl font-bold">
        {correctCount(state.questions, state.answers)}/{state.questions.length} correct
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 tabular-nums sm:grid-cols-4">
        <Stat label="Correct" value={stats.correct} />
        <Stat label="Wrong" value={stats.wrong} />
        <Stat label="Points" value={`+${stats.points}`} />
        <Stat label="Best streak this round" value={stats.bestStreak} />
      </dl>
      {progress && <LevelProgress before={progress.before.totalPoints} after={progress.after.totalPoints} />}
      {progress && <p>Best streak ever: {progress.after.bestStreak}</p>}
      <div>
        <button className={primary} onClick={() => dispatch({ type: "playAgain" })}>
          Play again
        </button>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm opacity-75">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}

function LevelProgress({ before, after }: { before: number; after: number }) {
  const level = rules.level.levelFor(after);
  const leveledUp = level > rules.level.levelFor(before);
  const start = rules.level.levelStart(level);
  const next = rules.level.levelStart(level + 1);
  const percent = Math.round(((after - start) / (next - start)) * 100);

  return (
    <div className="flex flex-col gap-2">
      {leveledUp && (
        <p className="rounded-lg bg-green-600/15 px-4 py-2 font-semibold" role="status">
          Level up! You reached level {level}.
        </p>
      )}
      <div className="flex items-baseline justify-between tabular-nums">
        <span className="font-semibold">Level {level}</span>
        <span className="text-sm opacity-75">
          {after}/{next} points to level {level + 1}
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-foreground/15"
        role="progressbar"
        aria-label={`Progress to level ${level + 1}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="h-full bg-foreground" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** The text of a streak notice (quiz-round spec). The numbers come from the scoring rule. */
function streakMessage(notice: StreakNotice): string {
  return notice.kind === "gained"
    ? `Streak bonus! Correct answers are now worth +${notice.points}.`
    : `Streak lost. The next correct answer is worth +${notice.nextPoints}.`;
}
