# Tasks

## 1. Rule contracts

- [ ] 1.1 Add `lib/scoring/types.ts` with `ScoringRule`, `LevelCurve`, `RoundScore` and `Progress` (design decision 1) and verify `npx tsc --noEmit` passes
- [ ] 1.2 Add `lib/scoring/contract.ts` with the shared contract checks for any `ScoringRule` and any `LevelCurve` (design decision 2), and verify with `lib/scoring/contract.test.ts`: the checks pass on a trivial valid fake rule and fail on a fake that returns negative points, and on a fake curve whose level decreases

## 2. Scoring rule "streak-bonus"

- [ ] 2.1 Implement `lib/scoring/streak-bonus.ts` (10 per correct answer, 15 when the current streak is 3 or more, 0 per wrong answer) and verify `lib/scoring/streak-bonus.test.ts` passes the ScoringRule contract and the scoring spec examples: first correct = 10, 3rd in a row = 15, 8th in a row = 15, wrong = 0 with streak reset, `v v v x v v v v v v` = 115 with best streak 6, all correct = 140 with best streak 10, all wrong = 0 with best streak 0, empty results = 0

## 3. Level curve "growing-curve"

- [ ] 3.1 Implement `lib/scoring/growing-curve.ts` (`levelStart(n) = 25(n-1)(n+2)`, `levelFor(total)` with no top level) and verify `lib/scoring/growing-curve.test.ts` passes the LevelCurve contract and the spec examples: 0 -> 1, 99 -> 1, 100 -> 2, 249 -> 2, 250 -> 3, 320 -> 3 with next level at 450, 2700 -> 10; a negative or non-finite total is treated as 0

## 4. Registry and active rules

- [ ] 4.1 Implement `lib/scoring/registry.ts` and `lib/scoring/game-rules.ts` (`DEFAULT_GAME_RULES`, `resolveGameRules`) and verify `lib/scoring/game-rules.test.ts`: the default ids resolve to "streak-bonus" and "growing-curve", and an unknown id falls back to the default of its kind

## 5. Player progress

- [ ] 5.1 Implement `parseProgress` and `applyRound` (design decisions 4 and 5) and verify `lib/scoring/progress.test.ts`: missing data, invalid JSON, unknown version, negative values and non-integer values all give fresh progress (0, 0); a valid entry is read back unchanged; `applyRound` of (100, 4) with a round of 115 points and best streak 6 gives (215, 6); a lower round streak keeps the record (8 stays 8)
- [ ] 5.2 Implement `createProgressStore(storage)` over a `Storage`-like object (key `quiz-ai.progress`, `version: 1`) and verify unit tests with an in-memory fake: a save followed by a load returns the same progress, a storage that throws on read gives fresh progress, and a storage that throws on write does not throw to the caller

## 6. Round statistics and summary state

- [ ] 6.1 Add the `roundStats(questions, answers, rule)` selector (design decision 3) and verify `lib/quiz/round-state.test.ts`: at round start 0 correct, 0 wrong, 0 points, streak 0; after 4 correct then 1 wrong it gives 4 correct, 1 wrong, 50 points, streak 0 and last answer +0; correct + wrong always equals the number of answered questions
- [ ] 6.2 Let the final `next` action carry `{ before, after }` progress into the `summary` state, and verify reducer tests: the summary holds both values, a non-final `next` ignores the field, and the existing no-skip and lock rules still pass

## 7. UI

- [ ] 7.1 Show the stats line (correct, wrong, points, streak) and the "+N" next to the correct/incorrect feedback in `QuestionView`, and verify in the browser with `npm run dev` on a local-bank round: the line starts at 0/0/0/0, and after answering 3 questions correctly the feedback shows "+15" and the line shows 3 correct, 0 wrong, 35 points, streak 3
- [ ] 7.2 Save progress in the last "next" handler (read, `applyRound`, save, dispatch) using `resolveGameRules(DEFAULT_GAME_RULES)`, and verify in the browser: after a round, reloading and playing another round adds to the previous total; reloading mid-round adds nothing
- [ ] 7.3 Render the new summary (correct/total, correct and wrong counts, round points, round best streak, level with progress bar to the next level, best streak ever, level-up notice only when the level went up, Play again) and verify in the browser: a first round of 100 or more points shows the level-up notice for level 2, and a following round that stays within the level shows no notice

## 8. Integration check

- [ ] 8.1 In the browser, set `localStorage["quiz-ai.progress"]` to invalid JSON, reload, play a round, and verify the app works, the summary starts from 0 total points, and the entry is valid after the round
- [ ] 8.2 Run `npm test` and `npm run lint` and verify zero failures and zero lint errors, showing the output

## Workflow follow-up

- After implementation and review, archive the change so the `scoring` and `player-progress` specs are created and the `quiz-round` spec is updated.
