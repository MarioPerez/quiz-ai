# Design

## Context

- The round is a pure reducer (`lib/quiz/round-state.ts`) driven by `app/_components/quiz-round.tsx`. Answers are stored as chosen option indexes, and `correctCount` is the only derived value today.
- Nothing is persisted. The app has no accounts and no database, and the whole round runs in the browser after `/api/round` delivers the questions.
- Vitest runs in a Node environment over `**/*.test.ts`. There is no DOM test setup, so logic must live in pure modules to be tested. The UI is checked in the browser.
- Project rule: points, streaks and levels are deterministic code with tests. The AI never decides them.
- The user plans a later change that adds an administrator UI to choose the scoring and level rules. This design must make that possible without building it.

## Goals / Non-Goals

**Goals:**
- Scoring and leveling are swappable rules, selected by an id, with one implementation each today.
- Every rule is a pure function that can be tested without a browser.
- Writing progress is a single, explicit step when a round finishes, safe against double execution.
- Any rule added later can be checked by the same contract tests.

**Non-Goals:**
- Persisting the choice of active rules, or any way to change it at runtime.
- Showing level or progress on the home screen (only the round and the summary show them).
- A migration path for saved points when the scoring rule changes (see Risks).

## Decisions

### 1. Rules are strategies behind two small interfaces

```
lib/scoring/
  types.ts           ScoringRule, LevelCurve, RoundScore, Progress
  streak-bonus.ts    ScoringRule  id "streak-bonus"   (10 / 15 from streak 3)
  growing-curve.ts   LevelCurve   id "growing-curve"  (start(n) = 25(n-1)(n+2))
  registry.ts        scoringRules, levelCurves: id -> implementation
  game-rules.ts      DEFAULT_GAME_RULES = { scoring: "streak-bonus", level: "growing-curve" }
                     resolveGameRules(ids) -> { scoring: ScoringRule, level: LevelCurve }
```

- `ScoringRule.score(results: boolean[]) -> RoundScore` takes one entry per answered question (`true` = correct), in order, and returns `perAnswer` points, `points`, `currentStreak` and `bestStreak`. It receives booleans, not questions, so a rule cannot depend on the question source or content (the scoring spec says points depend only on answers and the key).
- `LevelCurve.levelFor(total) -> number` and `LevelCurve.levelStart(level) -> number`. Progress toward the next level is derived from them: `levelStart(levelFor(total) + 1)`.
- The rest of the app asks `resolveGameRules(DEFAULT_GAME_RULES)` for the active rules and never imports an implementation directly. The future administrator change only has to supply different ids.
- An unknown id falls back to the default rule of that kind. This keeps a stale or bad stored choice from breaking the game once the administrator change stores one.

*Alternative: hard-code the formulas and refactor when a second rule arrives.* That is simpler today, but the user has already planned more rules and an administrator UI, and the registry costs two small files. *Alternative: a generic plugin system with configurable parameters (base points, bonus, step).* That is more flexible, but it designs the administrator UI ahead of its own change. Rules stay as code, chosen by id.

### 2. Shared contract tests for any rule

`lib/scoring/contract.ts` exports helpers that run the invariants against any implementation:
- **ScoringRule**: points are never negative; `perAnswer` has one entry per result; `points` is the sum of `perAnswer`; a wrong answer earns 0 and resets `currentStreak` to 0; scoring a prefix of the results gives the same leading `perAnswer` values. The last invariant is what makes the running display during the round consistent with the summary.
- **LevelCurve**: `levelFor(0) = 1`; `levelFor` never decreases as the total grows; `levelFor(levelStart(n)) = n` and `levelFor(levelStart(n + 1) - 1) = n` for the first levels.

Each implementation's own test file calls the contract and adds the exact numbers from the scoring spec (115, 140, 249/250, 2700 -> 10).

### 3. Round statistics are derived, not stored

The reducer keeps storing only `answers`. A pure selector `roundStats(questions, answers, rule)` builds the `boolean[]` of answered questions and returns the correct count, wrong count, points, current streak, best streak and the last answer's points. The question view and the summary both call it. Nothing new has to be kept in sync, and correct + wrong always equals the number of answered questions.

### 4. Progress is saved in the last "next" handler, not in an effect

When the player continues after the last question, the component's click handler does the following, in order:
1. It reads the saved progress.
2. It computes `after = applyRound(before, stats)` with a pure function: points are added and the best streak becomes the max of the two.
3. It saves `after`.
4. It dispatches `{ type: "next", progress: { before, after } }`.

The summary state carries `before` and `after`, so the summary can show the level-up notice (`levelFor(after) > levelFor(before)`) without reading storage again.

*Alternative: save in a `useEffect` when the phase becomes `summary`.* Effects can run twice (for example in React Strict Mode during development), and that would add the round's points twice. A user event runs once. *Alternative: read and write storage inside the reducer.* That would break the reducer's purity and its tests.

### 5. Progress store over `localStorage`, with defensive parsing

- One key, `quiz-ai.progress`, with the value `{ "version": 1, "totalPoints": number, "bestStreak": number }`. The level is not stored: it is always `levelFor(totalPoints)`, so changing the curve needs no migration.
- `parseProgress(raw: string | null) -> Progress` is pure. Missing data, invalid JSON, an unknown `version`, or values that are not non-negative integers all return a fresh progress (0, 0).
- `createProgressStore(storage)` wraps a `Storage`-like object, so tests pass an in-memory fake. Storage exceptions (disabled storage, quota) are caught: reading returns fresh progress and a failed write is ignored, so the round still ends normally.
- `version` lets a later change (for example points per rule) migrate the shape instead of discarding it.

### 6. Storage is touched only after a user action

Progress is read only in the last-answer handler, never during render. The server-rendered page and the first client render therefore stay identical, so there is no hydration mismatch, and the home screen does not need the saved data.

### 7. UI changes stay inside the existing component

`QuestionView` gains a stats line (correct, wrong, points, streak) and adds "+N" to the correct/incorrect feedback. The summary shows the fields listed in the quiz-round delta, with a simple progress bar: `totalPoints - levelStart(level)` over `levelStart(level + 1) - levelStart(level)`. UI text stays in English, like the rest of the app.

## Risks / Trade-offs

- [Switching the scoring rule later mixes point scales in one total] -> The level curve is safe to switch because the level is recomputed from the total. For the scoring rule, the administrator change must choose between resetting progress, storing points per rule (the `version` field allows that migration), or accepting the mix. This change decides nothing about it.
- [Progress lives in one browser and can be edited by hand] -> Accepted for a single-player MVP with no rewards. Edited values that are not valid count as unreadable and start fresh. Valid but inflated values are not detected.
- [A failed write loses the round's points silently] -> Rare (storage disabled or full). The round still ends normally, and the summary shows the progress that was computed.
- [The flat +5 bonus makes the streak weigh little on points] -> Accepted on purpose: the score rewards correct answers, and the best streak ever is shown as its own record.
- [Two tabs finishing rounds at the same time can overwrite each other] -> Accepted. Each write is read-modify-write in a single handler, and the window is very small for one player.

## Migration Plan

No existing data: the first round after deploy creates the `localStorage` entry. Rollback is a code revert. The leftover `quiz-ai.progress` key is harmless and is ignored by the old code.
