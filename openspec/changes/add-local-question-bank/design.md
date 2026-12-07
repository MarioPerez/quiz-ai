# Design

## Context

See proposal.md for the motivation. This change builds on the architecture of `add-quiz-round`.

- **The pipeline** (`prepareRound`) depends only on two ports:
  - `QuestionGenerator.generate(topic, count, avoid, signal)`
  - `FactChecker.answer(unkeyedQuestions, signal)`
  
  It requests 14 candidates, runs the shape check and dedupe, then the fact check, then at most one regeneration pass (`avoid` = texts already kept), and finally shuffles options and enforces exactly 10. The checker never sees the keys: the pipeline compares the checker's answers with `correctIndex`.
- **The Route Handler** `POST /api/round` is built by `createRoundHandler({ createAdapters })`. It validates the topic with `validateTopic`, then streams NDJSON events.
- **The UI** (`QuizRound`) is a reducer-driven client component with a free-text topic form.

## Goals / Non-Goals

**Goals:**
- Add a second pair of adapters without changing the pipeline or the Claude adapters.
- Keep the fact check real: it is moved to bank build time and recorded, not faked at play time.
- Make the bank reproducible and reviewable: plain JSON files, plus a written procedure for adding a topic.

**Non-Goals:**
- Deployment concerns (for example bundling bank files for serverless hosts). The app runs locally.
- A general plugin system for sources. Two sources, chosen by one setting.

## Decisions

### 1. Bank files: one JSON per topic, plus an index

```
data/question-bank/
  topics.json            [{ "name": "Sistema Solar", "file": "sistema-solar.json" }, ...]
  sistema-solar.json
  copa-del-mundo-1930-2022.json
  linux.json
```

Topic file:

```json
{
  "topic": "Sistema Solar",
  "language": "es",
  "coverage": null,
  "builtAt": "2026-12-06",
  "builtWith": "Claude Code (claude-opus-5-5)",
  "questions": [
    {
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "correctIndex": 2,
      "explanation": "...",
      "check": { "method": "independent-answer", "answer": "<option text>", "passed": true }
    }
  ]
}
```

For time-bound topics, `coverage` holds the period (for example `"1930–2022"`).

- **The index (`topics.json`) is what lists the topics.** A corrupted topic file therefore still appears in the list, and requesting it fails with `ai_unavailable`, as the spec requires. It does not quietly vanish.
- **The recorded check answer is the option text, not an index.** Text keeps working if someone reorders the options by hand.
- **The file is parsed with a Zod schema.** Zod is already a dependency. The schema checks only the file structure. Question rules remain the job of `checkShape`, so they are never duplicated.

Alternatives considered:
- Static `import` of the JSON: it is simpler, but a corrupted file would break the build instead of failing one round safely.
- One big file: more merge conflicts, and adding a topic means touching every topic.

### 2. Files are read from disk at request time

`lib/bank/` reads files with `fs/promises` from `path.join(process.cwd(), "data/question-bank")`, and every module there imports `server-only`.

- Reading per request keeps a hand edit visible without restarting the server.
- The files are small (about 24 questions each), so the cost is negligible.
- Read or parse errors become `AiUnavailableError`, which the pipeline maps to `ai_unavailable`.

### 3. LocalQuestionGenerator: random draws from checked questions

`generate(topic, count, avoid)`:
1. Load the topic file.
2. Keep the questions with `check.passed === true` whose normalized text is not in `avoid`.
3. Return `count` of them chosen at random, using the injectable `RandomSource`, so tests are deterministic.

With about 24 questions, the first pass draws 14, and a regeneration pass draws from the remaining ones. Questions that are not checked are never returned. The spec's "serve only questions recorded as checked" is enforced here, and again in decision 4.

### 4. BankFactChecker reports the recorded build-time answer

`answer(unkeyedQuestions)` finds each question in the bank by normalized text and returns the index, *in the options it was given*, of the recorded `check.answer` text. It returns `null` when:
- the question is not in the bank,
- it is not marked passed, or
- the recorded answer is not among the given options.

The pipeline then compares that answer with `correctIndex`, exactly as in live mode. A hand edit that changes the key without updating the check record makes the two disagree, and the question is discarded.

Alternative considered: a checker that always confirms the key. Rejected, because it is a rubber stamp. It would hide hand edits that broke the key and would make "validated" mean nothing.

### 5. Source selection: one server-only setting

`getQuestionSource()` reads `process.env.QUIZ_AI_SOURCE`. The value `"claude"` selects live generation; any other value, or no value, selects `"local"`. A setting named without `NEXT_PUBLIC_` never reaches the browser.

`app/api/round/route.ts` passes `createAdapters` and a topic policy chosen by source:
- `local`: bank adapters, and a topic must exactly match a name in `topics.json`;
- `claude`: Claude adapters and the existing `validateTopic`.

`createRoundHandler` gains an optional `acceptTopic(raw) => Promise<{ok, topic} | {ok: false, error}>` dependency. Its default is the current `validateTopic`, so existing tests stay valid.

### 6. GET /api/source tells the UI what to render

It returns `{ "source": "local", "topics": ["Sistema Solar", ...] }` or `{ "source": "claude" }`. It returns names only: no questions and no keys.

`QuizRound` fetches it on mount, with a small "loading topics" state. In local mode, `TopicForm` renders one button per topic, and clicking a button starts the round. In live mode, it renders the current text field.

If the request fails, the screen shows an error with a retry action. It does not silently fall back to free text, because that would let the player request topics the server will reject.

Alternative considered: render the mode on the server with a Server Component that reads the env and the index. That would be cleaner in Next.js, but it moves the existing client component's boundary and spreads more change through the UI. The endpoint keeps the change small. Revisit it later if needed.

### 7. Integrity test over the real bank files

`test/question-bank.test.ts` reads `topics.json` and every topic file with the same loader. For each topic it asserts:
- the file parses;
- every question passes `checkShape`;
- `dedupe` removes nothing;
- at least 10 questions are checked;
- every check record's `answer` equals the option at `correctIndex`;
- time-bound topics (those with `coverage`) contain no question text matching "último|actual|más reciente|latest|current|most recent".

A failure names the topic and the question.

### 8. Building a topic: a scripted, two-context procedure

Claude Code (the developer's subscription) builds the bank. The procedure is written in `data/question-bank/README.md`, and two small Node scripts (`scripts/bank/*.mjs`, no new dependencies) support it:

1. **Generate:** Claude Code writes about 30 candidates to `tmp/bank/<slug>.candidates.json` (gitignored).
2. **Strip keys:** `node scripts/bank/strip-keys.mjs <slug>` writes `<slug>.unkeyed.json`, which holds only the question text and options.
3. **Independent answer:** a **separate Claude Code subagent**, given only the unkeyed file, writes `<slug>.answers.json` (the chosen option text, or null). A fresh context that never saw the keys is the closest thing to an independent checker available without the API.
4. **Merge:** `node scripts/bank/merge.mjs <slug>`:
   - keeps the candidates whose answer matches the key, and records `check`;
   - drops the others;
   - reports the counts.
5. **Shape check:** `npm test` runs the integrity test over the result.

### 9. Claude adapters are untouched

The live path is unchanged and is selected with `QUIZ_AI_SOURCE=claude`. Its manual end-to-end task (10.2 in `add-quiz-round`) stays blocked until API credits exist.

## Risks / Trade-offs

- **[Same model generates and checks]** → A shared misconception passes. Mitigation: the bank is reviewable JSON, and a person can correct a question by editing it (the integrity test re-checks the shape). This limit is stated in the proposal.
- **[Knowledge cutoff, June 2026]** → Recent facts may be wrong. Mitigation: time-bound topics carry a period in their name and `coverage`, and the integrity test rejects "latest/current" wording.
- **[Repetition]** → With 24 questions per topic, rounds overlap. That is accepted for now, and adding questions is cheap.
- **[Keys in the repo]** → The answers are readable in the repository. That is acceptable for single player (the same reasoning as keys in the browser, see `add-quiz-round`).
- **[Rounds overlap from the start]** → Every round draws from the same pool. This is acceptable for a learning project.

## Migration Plan

1. Archive `add-quiz-round` first, because this change modifies its `quiz-round` spec.
2. Ship with `local` as the default. Developers who have API credits set `QUIZ_AI_SOURCE=claude`.
3. Rollback: set `QUIZ_AI_SOURCE=claude`, or revert the change. The live path is untouched.
