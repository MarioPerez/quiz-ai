# Tasks

## 1. Bank format and loader

- [ ] 1.1 Implement `lib/bank/schema.ts` (Zod schemas for `topics.json` and a topic file, per design decision 1) and verify a unit test accepts a valid sample and rejects a file with a missing `questions` field and one with a `check` record missing `passed`
- [ ] 1.2 Implement `lib/bank/load.ts` (`listBankTopics()` and `loadBankTopic(name)` reading `data/question-bank/` at request time, mapping read or parse errors to `AiUnavailableError`) and verify unit tests against a temporary fixture directory: topic names listed from the index, unknown topic rejected, corrupted topic file raises `AiUnavailableError`

## 2. Local adapters

- [ ] 2.1 Implement `LocalQuestionGenerator` (random draw of checked questions excluding `avoid`, injectable `RandomSource`) and verify unit tests: returns `count` distinct questions, never returns unchecked questions, never returns a question in `avoid`, returns fewer when the pool is short
- [ ] 2.2 Implement `BankFactChecker` (returns the index of the recorded check answer text within the given options, `null` otherwise) and verify unit tests: matching answer, reordered options still map correctly, unknown question gives `null`, unchecked question gives `null`, key edited by hand without updating the check makes the pipeline discard the question
- [ ] 2.3 Verify the pipeline with the local adapters end to end in a unit test: a 24-question fake bank yields exactly 10 shuffled questions; a bank with 8 valid questions yields `not_enough_valid_questions`; a corrupted bank yields `ai_unavailable`

## 3. Source selection and server

- [ ] 3.1 Implement `getQuestionSource()` (`QUIZ_AI_SOURCE`: `claude` selects live, anything else or unset selects `local`) and verify unit tests for unset, `claude`, `local` and an unknown value
- [ ] 3.2 Add the optional `acceptTopic` dependency to `createRoundHandler` (default: `validateTopic`) and verify the existing round-handler tests still pass and a new test shows an unknown bank topic returns 400 without creating adapters
- [ ] 3.3 Wire `app/api/round/route.ts` to pick adapters and topic policy by source, and verify with `npm run build` that it compiles and that no `QUIZ_AI_SOURCE` value appears in `.next/static`
- [ ] 3.4 Add `GET /api/source` returning `{source:"local", topics}` or `{source:"claude"}` (names only) and verify unit tests on its handler for both sources and that the local response contains no question text

## 4. UI topic list

- [ ] 4.1 Add a client helper that fetches `/api/source` and verify unit tests: local response, live response, network failure reported as an error
- [ ] 4.2 Update `QuizRound`/`TopicForm`: loading-topics state, one button per bank topic in local mode (no text field), current text field in live mode, error with retry when the source request fails; verify in the browser with the dev server (local mode lists the 3 topics and starting one shows the loading state) and with a mocked failing `/api/source` (error and retry shown)

## 5. Bank build tooling

- [ ] 5.1 Add `scripts/bank/strip-keys.mjs` and `scripts/bank/merge.mjs` (design decision 8) and add `/tmp/bank/` to `.gitignore`; verify by running both on a 3-question sample: the unkeyed file holds no `correctIndex` or `explanation`, and merge keeps only the matching questions and prints kept/dropped counts
- [ ] 5.2 Write `data/question-bank/README.md` with the step-by-step procedure for adding a topic (including the time-bound topic rules) and verify by following it for the first topic in group 6

## 6. Bank content and integrity

- [ ] 6.1 Add `test/question-bank.test.ts` (design decision 7) and verify it fails on a deliberately malformed sample topic and passes once the sample is removed
- [ ] 6.2 Build the topic "Sistema Solar" (Spanish) with the procedure, and verify `npm test` passes with at least 20 checked questions
- [ ] 6.3 Build the topic "Historia de la Copa del Mundo (1930–2022)" (Spanish, `coverage` set, no latest/current questions), and verify `npm test` passes with at least 20 checked questions
- [ ] 6.4 Build the topic "Linux" (Spanish), and verify `npm test` passes with at least 20 checked questions

## 7. Integration check

- [ ] 7.1 Play one full round per topic in the browser with no `QUIZ_AI_SOURCE` set, and verify: the topic list shows the 3 topics, each round has 10 questions in Spanish with feedback and explanations, the summary count matches, a second round on the same topic draws a different set, and the server log shows no Claude request
- [ ] 7.2 Run `npm test` and `npm run lint` and verify zero failures and zero lint errors, showing the output

## Workflow follow-up

- Archive `add-quiz-round` before archiving this change (this change modifies its `quiz-round` spec).
- Archive this change after review.
