# Tasks

## 1. Value of the next correct answer

- [x] 1.1 Add `nextCorrectPoints(rule, results)` in `lib/scoring/` (design decision 1) and verify with a Vitest test against the streak-bonus rule and the scoring spec examples: no answers = 10, `v` = 10, `v v` = 15, `v v v v x` = 10
- [x] 1.2 Add a contract check in `lib/scoring/contract.ts` that `nextCorrectPoints` is never negative and equals the points a correct answer then earns, and verify `lib/scoring/contract.test.ts` and `lib/scoring/streak-bonus.test.ts` pass

## 2. Streak notice

- [x] 2.1 Add `streakNotice(results, rule, isLastQuestion)` to `lib/quiz/round-state.ts` (design decision 2) and verify with `lib/quiz/round-state.test.ts` covering every quiz-round spec scenario: gained on `v v v` (+15), none on `v v v v`, lost on `v v v v x` (+10), none on `v v x`, none on `v`, none when the bonus is lost on the last question, gained on the last question, regained on `v v v x v v v`
- [x] 2.2 Verify with a test that `streakNotice` uses only the rule: a fake rule with a bonus from the 2nd correct answer gives "gained" on `v v` with its own points

## 3. Feedback UI

- [x] 3.1 Show the notice in the feedback block of `app/_components/quiz-round.tsx`, inside the existing live region, with the texts "Streak bonus! Correct answers are now worth +N." and "Streak lost. The next correct answer is worth +N." (design decision 3), and verify `npx tsc --noEmit` passes
- [x] 3.2 Verify in the browser with the local question bank: the 3rd correct answer in a row shows the bonus message, the 4th shows none, a wrong answer after it shows the lost message with +10, a wrong 3rd answer shows none, and a wrong last answer shows none

## 4. Checks

- [x] 4.1 Run `npm test` and `npm run lint` and verify both pass with no failures or errors
