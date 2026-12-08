# Design

## Context

- Scoring rules implement `ScoringRule.score(results)` (`lib/scoring/types.ts`), which returns the points of each answer. The contract tests (`lib/scoring/contract.ts`) already require prefix consistency: scoring the first n answers gives the same leading points as scoring all of them.
- `roundStats()` (`lib/quiz/round-state.ts`) derives the running counts and `lastPoints` from the answers and the active rule. The feedback block in `app/_components/quiz-round.tsx` shows "Correct!"/"Incorrect." and "+N" inside an `aria-live="polite"` region.
- Vitest runs in Node with no DOM tests, so the decision logic must be pure. The UI is checked in the browser.
- See proposal.md for why; see the delta specs for the exact behavior.

## Goals / Non-Goals

**Goals:**
- Decide the streak message with a pure, rule-agnostic function, tested without a browser.
- Take every number in the message from the active scoring rule.

**Non-Goals:**
- Changing the `ScoringRule` interface or the streak-bonus rule.
- Localizing the messages (the UI is English today).

## Decisions

### 1. The next correct answer's value is probed from the rule, not added to the interface

`nextCorrectPoints(rule, results)` returns `rule.score([...results, true])`'s last per-answer value. Prefix consistency, already enforced by the contract, guarantees this is exactly what the next answer earns if correct.

- *Alternative:* add `nextCorrectPoints` to `RoundScore` and make every rule compute it. Rejected: every future rule would have to implement it, and a second source of truth could disagree with `score()`. The probe has one source of truth and costs one extra call per answer on 10 booleans.
- The contract tests get one more check: the probed value is never negative.

### 2. A pure `streakNotice()` decides the message

`streakNotice(results, rule, isLastQuestion)` returns `{ kind: "gained", points }`, `{ kind: "lost", nextPoints }` or `null`:

- **gained**: the latest answer is correct, the answer before it is also correct, and the latest answer earned more points than that one. `points` is what the latest answer earned.
- **lost**: the latest answer is wrong, `isLastQuestion` is false, the answer before it is correct, and that answer earned more points than `nextCorrectPoints(results)`. `nextPoints` is that new, lower value.
- otherwise `null`.

Both cases compare with the answer just before, which keeps the function free of streak-bonus constants such as `BONUS_FROM_STREAK`, so another rule gets correct messages without code changes.

- *Alternative:* compare with `BONUS_FROM_STREAK` directly. Rejected: it ties the UI to one rule, which the admin-rules change would then have to undo.
- *Edge:* with the gained condition requiring the previous answer to be correct, a correct answer after a wrong one (10 > 0) never counts as "gained".
- *Rejected during implementation:* "lost" as "the next correct answer is worth less than before the wrong answer". On `v v x` the next answer would have been the 3rd in a row (+15), so it announced a loss of a bonus the player never earned, contradicting the "streak without a bonus" scenario. Comparing with what the previous answer actually earned matches it.

### 3. The UI only formats the notice

`quiz-round.tsx` computes the notice from the answered results, the module-level rules and `isLast`, and renders the English text from the specs under the existing feedback line, inside the same live region, so screen readers announce it with the feedback. The notice lives next to `roundStats()` in `lib/quiz/round-state.ts`, because it depends on the round's answers and on whether the question is the last one.

## Risks / Trade-offs

- [A future rule whose answer values change without a streak (for example time-based points)] → the gained/lost text would still be literally true ("worth +N"), but the word "streak" could mislead. The admin-rules change can let a rule supply its own wording if that happens.
- [The probe assumes prefix consistency] → it is already a contract invariant, so any rule that breaks it fails its tests before reaching the UI.
