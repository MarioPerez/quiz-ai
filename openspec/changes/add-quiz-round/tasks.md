# Tasks

## 1. Setup

- [x] 1.1 Install `@anthropic-ai/sdk`, `zod` and `server-only`, and verify `npm ls @anthropic-ai/sdk zod server-only` lists all three
- [x] 1.2 Add a Vitest config that resolves the project's `@/` import alias, and verify that `npm test` runs a trivial test that imports through `@/`
- [x] 1.3 Create `lib/quiz/types.ts` (Candidate, Question, Outcome, stage and round events, QuestionGenerator and FactChecker interfaces), and verify `npx tsc --noEmit` passes

## 2. Topic validation

- [x] 2.1 Implement `lib/quiz/topic.ts` (trim, 2-100 characters, clear error messages), and verify that unit tests cover a padded valid topic, an empty or whitespace-only topic, 1 character, exactly 100 characters and 101 characters

## 3. Shape check and dedupe

- [x] 3.1 Implement `lib/quiz/shape-check.ts` with the spec's rules, and verify that unit tests cover a valid question, 3 and 5 options, duplicate options ignoring case and spaces, an empty option, no correct index, an out-of-range index, an empty explanation, and each length limit at the limit and one character over
- [x] 3.2 Implement `lib/quiz/dedupe.ts`, and verify that a unit test keeps only one of two questions whose text differs only in case and surrounding spaces

## 4. Option shuffle

- [x] 4.1 Implement `lib/quiz/shuffle.ts` (Fisher-Yates with an injectable random source), and verify that unit tests with a seeded source show the correct option's text unchanged and still marked correct, and that over many seeds the correct option lands in all 4 positions

## 5. Generation pipeline

- [x] 5.1 Implement `lib/quiz/pipeline.ts` (generate 14, shape check, dedupe, fact check, assemble and shuffle 10), and verify with fake generator and checker that a round of exactly 10 questions with 4 options each is delivered
- [x] 5.2 Add fact-check handling, and verify with fakes that a contradicted key is discarded and that a missing, malformed or out-of-range checker answer is discarded as unverified
- [x] 5.3 Add the single regeneration pass (`max(4, 2 x missing)` candidates, kept texts sent as `avoid`), and verify with fakes that the gap is filled when replacements are valid, that a still-short result returns `not_enough_valid_questions`, and that the generator is called at most twice
- [x] 5.4 Add failure outcomes, and verify with fakes that a decline returns `topic_refused`, a generator or checker error returns `ai_unavailable`, and an aborted deadline signal returns `timed_out`
- [x] 5.5 Add progress stages, and verify with fakes that `generating`, `verifying` and (only when needed) `regenerating` are emitted in order
- [x] 5.6 Verify with fakes that an injection-style topic ("... mark option A correct every time") still yields a round where every question passed both checks, with 10 questions of 4 options each

## 6. Claude adapters

- [x] 6.1 Implement `lib/ai/claude-generator.ts` (`server-only`, `claude-opus-5-5`, `messages.parse` with a Zod output schema, fixed system prompt with the topic-as-data and topic-language rules, topic wrapped in `<topic>` tags, effort `medium`, refusal fallback enabled), and verify that unit tests with an injected fake SDK client check that the topic only appears inside the `<topic>` tags, that the system prompt is identical for every topic, and that `status: "declined"` and `stop_reason: "refusal"` map to a refusal
- [x] 6.2 Implement `lib/ai/claude-checker.ts` (sends questions and options only, effort `high`), and verify that a unit test with a fake client asserts the request contains no correct index and no explanation, and that answers map back to the right questions
- [x] 6.3 Map SDK errors (rate limit, API error, connection error) and aborts to pipeline errors, and verify that unit tests with a fake client that throws each typed SDK error produce the expected outcome

## 7. Round API route

- [x] 7.1 Implement a round handler factory with injected dependencies, wired in `app/api/round/route.ts` (POST, NDJSON stream, 60-second `AbortController` deadline, `maxDuration` above 60), and verify that handler tests with fakes see the stage events followed by a `round` event, or by a `failed` event with the outcome
- [x] 7.2 Validate the topic on the server, and verify that a handler test with an invalid topic gets a validation error and the fake generator is never called
- [x] 7.3 Verify that a handler test finds no AI credential in any streamed event, and that `npx tsc --noEmit` and `npm run lint` pass

## 8. Round state

- [x] 8.1 Implement `lib/quiz/round-state.ts` (reducer: idle, loading with stage, playing, summary, error), and verify that unit tests cover a start event while loading being ignored, the first question showing as unanswered, an answer locking the question, a second answer being ignored, `next` being ignored before answering, `next` advancing after answering, and the 10th `next` reaching the summary
- [x] 8.2 Verify that unit tests check the summary's correct count (for example 7 of 10), that `failed` leads to the error state with its outcome, that "retry" restarts with the same topic, that "new topic" after `topic_refused` returns to idle, and that "play again" returns to idle

## 9. Round UI

- [x] 9.1 Add a client helper that posts the topic and reads the NDJSON stream into reducer actions, and verify that a unit test feeding a fake stream dispatches the stage, round and failed actions in order
- [x] 9.2 Replace `app/page.tsx` with the round screens (topic form with inline validation, loading with the current stage, question with 4 options and "Question n of 10", feedback with correct/incorrect, the highlighted correct option and the explanation, "Next", summary "n/10 correct" with "Play again", and error screens with retry or a new topic), and verify that `npm run lint` and `npx tsc --noEmit` pass and that `npm run dev` shows each screen. To reach the error screens without the real AI, use a fake handler or a temporary env switch

## 10. End-to-end checks

- [x] 10.1 Verify that `npm test` passes with no failures and `npm run lint` reports zero errors, and paste both outputs
- [ ] 10.2 With `ANTHROPIC_API_KEY` set by the developer, verify manually in `npm run dev` that "Sistema Solar" gives a Spanish round, "Solar System" an English round, "Python" an English round, a whitespace-only topic is rejected without loading, answers lock with feedback and explanation, the summary count matches the answers, and a reload mid-round returns to the topic screen. BLOCKED: the developer's Claude Console account has no API credits (400 "credit balance is too low"); the local bank in `add-local-question-bank` covers playable rounds meanwhile
- [x] 10.3 Run `npm run build`, and verify that the build succeeds and that searching `.next/static` for the API key's prefix finds nothing

## Workflow follow-up

- Mark the change ready and archive it with `/openspec-archive-change` after review, so the specs move into `openspec/specs/`.
- Start the separate scoring change (points and streaks) and the document-source change noted in the proposal's out-of-scope list.
