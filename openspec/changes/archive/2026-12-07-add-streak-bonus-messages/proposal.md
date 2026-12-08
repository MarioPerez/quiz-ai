# Proposal

## Why

During a round the feedback shows "+10" or "+15", but nothing tells the player why the value of a correct answer changed. A player who reaches the streak bonus does not learn that their answers are now worth more, and a player who breaks the streak does not learn that the next correct answer is worth less. A short message at those two moments makes the scoring rule visible and rewarding.

## What Changes

- The answer feedback shows a message when a correct answer starts earning the streak bonus, for example "Streak bonus! Correct answers are now worth +15."
- The answer feedback shows a message when a wrong answer ends a streak that was earning the bonus, for example "Streak lost. The next correct answer is worth +10."
- No message is shown when a wrong answer breaks a streak that had no bonus yet (a streak of 1 or 2).
- On the last question of the round the "streak lost" message is not shown, because there is no next answer. The "streak bonus" message is still shown, because it explains the "+15".
- The point values in the messages come from the active scoring rule, not from the UI, so the messages stay correct if another scoring rule is added later.
- Points still never decrease. This change does not modify how points are earned.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `scoring`: adds a requirement that the points the next correct answer would earn are known from the answers so far, under the active rule.
- `quiz-round`: adds two requirements: the answer feedback announces when the streak bonus is gained, and when it is lost.

## Impact

- `lib/scoring/`: a pure helper that asks the active rule what the next correct answer would earn, with tests.
- `lib/quiz/` (or `lib/scoring/`): a pure function that decides which streak message, if any, follows the latest answer, with tests.
- `app/_components/quiz-round.tsx`: the feedback block shows the message inside its existing live region.
- No change to saved progress, the level curve, question generation or the local question bank.

### If the AI fails or generates an incorrect question

Nothing new depends on the AI. Messages are computed from the answer results and the scoring rule only, after a question has already passed validation. If generation fails, the existing recoverable error is shown and no round, points or messages exist. If a question's answer key were wrong, the message would follow the same right-or-wrong result the player already sees, so it never contradicts the feedback.

## Out of scope

- Any change to how points are earned, including negative points or penalties.
- Messages for streak milestones that do not change an answer's value (for example "5 in a row!").
- Animations, sounds or confetti.
- Level-up messages during the round (the summary already announces level-ups).
- Choosing the scoring rule from an admin UI (a separate future change).
