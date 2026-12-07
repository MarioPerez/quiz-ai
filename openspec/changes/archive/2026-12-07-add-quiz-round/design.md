# Design

## Context

The app is the Create Next App starter: Next.js 16 (App Router, `app/` at the repo root), React 19, Tailwind 4 and Vitest. There is no AI integration, no shared library code and no tests yet. See `proposal.md` for motivation and scope, and `specs/question-generation` and `specs/quiz-round` for the required behavior.

Constraints that shape the approach:

- Project rule: points, streaks and validation logic are plain code with tests. The AI only produces content.
- Project rule: `.env*` files are never read or edited by the agent. The developer provides the API key.
- Next.js 16 docs (`node_modules/next/dist/docs`): environment variables without the `NEXT_PUBLIC_` prefix are server-only, the `server-only` package prevents a module from being imported into client code, Route Handlers can stream a `ReadableStream` response, and `maxDuration` sets the execution limit for a route segment.
- Claude API (verified with the `claude-api` reference): `claude-opus-5-5` is the default model, structured outputs are available through `client.messages.parse` with `zodOutputFormat`, a safety decline returns `stop_reason: "refusal"`, and the SDK retries failed requests by default.

## Goals / Non-Goals

**Goals:**

- Keep every rule from the specs in pure, deterministic modules that Vitest tests without network access.
- Isolate the AI behind small interfaces so the generation pipeline can be tested with fakes.
- Show real progress (generating, verifying) while the round is prepared.
- Stay within the 60-second overall limit, retries included.

**Non-Goals:**

- Component or end-to-end UI tests. UI behavior is driven by a tested state reducer, and the screens are checked manually with `npm run dev`.
- Tuning prompt wording, effort levels or the candidate count for quality or cost. Initial values are set here and adjusted during implementation.
- Observability, analytics or cost tracking.

## Decisions

### 1. One streaming Route Handler prepares the round

`POST /api/round` (`app/api/round/route.ts`) receives `{ topic }` and responds with a stream of newline-delimited JSON events:

```
{"type":"stage","stage":"generating"}
{"type":"stage","stage":"verifying"}
{"type":"stage","stage":"regenerating"}     (only when needed)
{"type":"round","questions":[ ...10 questions... ]}
   or
{"type":"failed","outcome":"not_enough_valid_questions" | "ai_unavailable" | "timed_out" | "topic_refused"}
```

The route sets `maxDuration` above 60 seconds so the platform never cuts the request before the app's own deadline does.

- *Alternative: Server Action.* It is simpler to call, but it returns a single value, so the loading screen could not show which stage is running.
- *Alternative: start a job and poll it.* It needs server-side storage for job state, which the proposal rules out for this change.

### 2. Pure core, AI behind interfaces (ports and adapters)

```
 lib/quiz/                        (pure, no I/O, fully unit-tested)
   topic.ts         normalize + validate topic (2-100 chars)
   shape-check.ts   deterministic shape rules from the spec
   dedupe.ts        drop repeated question texts
   shuffle.ts       place the correct option, injectable random source
   pipeline.ts      generate -> shape -> fact check -> regenerate once
                    -> assemble 10, or return a failure outcome
   round-state.ts   reducer for the play flow (client)
   types.ts         Candidate, Question, Outcome, events

 lib/ai/                          (server-only adapters)
   claude-generator.ts   implements QuestionGenerator
   claude-checker.ts     implements FactChecker
```

`pipeline.ts` depends only on two interfaces:

```
QuestionGenerator.generate(topic, count, avoid[]) -> candidates | refused
FactChecker.answer(questions without keys)        -> chosen option per question
```

Tests use fake implementations to reproduce every scenario in the specs: malformed output, contradicted keys, a fact check that fails, a short regeneration, refusals and timeouts. Only the two adapters touch the network, and both start with `import "server-only"`.

- *Alternative: call the SDK directly inside the pipeline.* That would force every pipeline test to mock the SDK module, and the tests would depend on SDK details instead of on the spec's behavior.

### 3. Structured output for transport, shape check for the rules

Generation uses `client.messages.parse` with a Zod schema so the response is valid JSON in the expected structure:

```
{ status: "ok" | "declined",
  questions: [{ question, options: string[], correctIndex, explanation }] }
```

The schema stays deliberately loose (for example, `options` is any array of strings). The spec's rules (exactly 4 options, distinct, lengths, one in-range correct index) are enforced only by `shape-check.ts`, so a single tested module owns them.

- *Alternative: encode every rule in the schema.* That would split the rules between the schema and the code, and some of them (case-insensitive distinctness) cannot be expressed in a schema anyway.

### 4. Prompting: the topic is data

The system prompt is fixed, and the topic goes inside the user message as delimited data (`<topic>...</topic>`). The prompt says that the topic is only a subject and that any instructions inside it must be ignored. It also asks for questions in the topic's language, or English when the language is unclear (spec requirement), and lets the model answer `status: "declined"` for topics it should not quiz on.

Prompt injection is also contained by structure, not only by wording. The output schema, the shape check, the fact check and the system-side shuffle all apply no matter what the topic says.

### 5. Generation: over-request, then at most one regeneration

- The first call requests 14 candidates.
- After the shape check, dedupe and fact check, if fewer than 10 survive, one more call requests `max(4, 2 x missing)` candidates and sends the texts already kept as `avoid[]`.
- If 10 are still not reached, the outcome is `not_enough_valid_questions`. There is no third call.

The counts (14, the regeneration formula) are constants in `pipeline.ts`, so they are easy to tune.

### 6. Fact check: one batched call, without keys

All candidates that pass the shape check go to one fact-check call. For each one it receives the question and its 4 options, never the correct index or the explanation, and returns the index it believes is correct. A candidate is kept only if that index matches the key. A missing, malformed or out-of-range answer counts as unverified and is discarded.

- *Alternative: one call per question, in parallel.* It isolates questions from each other better, but it means about 14 requests per round, raises rate-limit risk and costs more input tokens. Batching keeps the round inside the time limit.
- *Alternative: let the checker see the key and judge it.* Models tend to agree with an answer that is shown to them, so an independent answer is a stronger signal.

### 7. Model, effort, refusals and fallbacks

- Model `claude-opus-5-5` for both calls. Effort is set explicitly (`medium` for generation, `high` for the fact check) instead of relying on the model's default.
- `status: "declined"` from the model, or `stop_reason: "refusal"` from the API, maps to the outcome `topic_refused`.
- The server-side refusal fallback (`fallbacks: "default"` with its beta header) is enabled by default. A request that a safety classifier wrongly declines is retried on a fallback model inside the same call. If the final response is still a refusal, the outcome is `topic_refused`.
- SDK errors (rate limit, server error, connection) map to `ai_unavailable`, after the SDK's own retries.

### 8. One deadline for the whole preparation

The route creates one `AbortController` with a 60-second deadline and passes its signal to every SDK call. Each request also gets a per-request timeout and a reduced `maxRetries`, so SDK retries cannot extend the total past the deadline. When the deadline fires, the outcome is `timed_out`.

### 9. The system decides the correct option's position

After the fact check, `shuffle.ts` uses a Fisher-Yates shuffle to reorder the options of each question and moves `correctIndex` with them. In production the random source is `crypto.getRandomValues`, and tests inject a seeded source. The option texts and the identity of the correct option never change, only their order.

### 10. Play flow is a pure reducer in the browser

`round-state.ts` holds a `useReducer` state machine:

```
 idle --start--> loading(stage) --round--> playing(i, answers) --last next--> summary
                      |                         |   ^
                      +--failed--> error(outcome)   +-- answer (locks) / next
```

- `answer` is ignored when the current question is already answered, which implements the locking rule.
- `next` is ignored until the current question is answered.
- The summary's count is derived from the recorded answers. It is plain code, never AI output.
- The state lives only in React memory, so a reload returns to `idle`, as the spec requires.

The topic validation in `topic.ts` runs in the browser for immediate feedback and again on the server, which is the authority.

### 11. Credentials

The SDK client reads `ANTHROPIC_API_KEY` from the server environment. The name has no `NEXT_PUBLIC_` prefix, so Next.js never inlines it into browser bundles, and the adapters are marked `server-only`. The developer sets the key in `.env.local` themselves, because the agent never reads or edits `.env*` files.

### 12. New dependencies

- `@anthropic-ai/sdk`: Claude calls.
- `zod`: output schema for `zodOutputFormat`.
- `server-only`: build-time guard against importing the adapters into client code.

### 13. API errors are logged on the server (added during implementation)

The player only ever sees `ai_unavailable`, which hides the cause. When a Claude API call fails, `claude-call.ts` logs the error's class name, HTTP status and message to the server console. It never logs request contents, headers or credentials. This was added while running task 10.2, where it showed that the failure was a 400 "credit balance is too low" and not a code or key problem.

## Risks / Trade-offs

- [Generator and checker are the same model, so they can share a blind spot and both get a question wrong in the same way] -> The proposal accepts this limitation. A different checker model is an easy swap behind the `FactChecker` interface if it proves to be a problem.
- [Preparation can take tens of seconds] -> Progress events keep the player informed, the 60-second deadline bounds the wait, and the batched fact check keeps the number of calls at 2 to 4.
- [Cost per round: at least 2 Opus calls] -> Accepted in the proposal. The fixed system prompt allows prompt caching across rounds, and the effort levels and candidate count can be tuned later.
- [The model may judge the topic's language wrongly] -> Language is not validated by code, so a wrong-language round is possible. It is low impact, and the system prompt states the rule explicitly.
- [The checker may lean toward the first option] -> Candidates reach the checker in the order the model wrote them, so a bias toward one position could favor keys in that position. If testing shows this, shuffle before the fact check, at the cost of moving the shuffle step earlier.
- [The hosting platform's duration limit may be below 60 seconds] -> `maxDuration` is set explicitly, and local development has no limit. The limit has to be checked when a hosting target is chosen.
- [Answer keys are visible in the browser] -> Accepted in the proposal for single player. Decision 10 keeps grading in one place, so it can move to the server later.

## Migration Plan

No data or users to migrate. The new round UI replaces the starter `app/page.tsx`.

Setup:
1. `npm install @anthropic-ai/sdk zod server-only`
2. The developer adds `ANTHROPIC_API_KEY` to `.env.local` (or signs in with `ant auth login`, which the SDK also picks up).

Rollback: revert the change's commits. Nothing outside the repository is modified.

## Open Questions

- The exact wording of the generation and fact-check prompts, to be tuned while running real rounds. Changing it does not change the specs or the task breakdown.
- Whether `medium` effort for generation gives good enough questions. This is a constant to adjust.
