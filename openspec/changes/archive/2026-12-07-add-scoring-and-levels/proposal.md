# Proposal

## Why

Quiz AI is meant to be a gamified quiz, but a round today only ends with a count of correct answers, and nothing is kept between rounds. Points, streaks and levels give the player a reason to keep answering well and to come back. The round flow is in place, so this is the next layer to add.

## What Changes

- Each answer earns points: 10 for a correct answer, 15 for a correct answer from the 3rd correct answer in a row onwards, 0 for a wrong answer. Points are never taken away.
- A streak counts correct answers in a row within one round. A wrong answer resets it to 0, and every round starts at 0.
- Levels are derived from the player's total points with a growing curve: each level needs 50 more points than the previous one (level 2 at 100, level 3 at 250, level 4 at 450, ...), with no top level.
- The player's progress (total points and best streak ever) is saved in the browser and survives reloads. It is saved only when a round finishes. A round abandoned or reloaded mid-way adds nothing.
- During the round the player sees the correct count, the wrong count, the round's points and the current streak, plus the points earned by each answer (for example "+15").
- The end-of-round summary shows the correct and wrong counts, the points earned, the round's best streak, a level-up notice when the level went up, the progress toward the next level, and the best streak ever. **BREAKING** (spec level): the quiz-round summary requirement currently forbids showing points, streaks or levels; this change replaces it.
- Scoring and leveling are built as interchangeable rules selected by an identifier, with exactly one rule of each kind today. Later changes can add other rules without touching the round.

### If the AI fails or generates an incorrect question

- The AI never decides points, streaks or levels. They are computed by deterministic code from the player's answers and the answer key.
- If generation fails, no round starts, so no points are earned and the saved progress is unchanged.
- Questions are validated before they are shown (existing behavior). If a validated question still has a wrong key, the player is scored against that key. This change does not add a way to dispute or correct a question.

## Out of scope

- An administrator UI to choose the scoring or level rules (a separate future change).
- Any scoring rule or level curve other than the two defined here.
- What happens to saved points when the scoring rule is switched (noted as a risk in design.md, to be settled with the administrator change).
- Daily streaks (days played in a row).
- Accounts, server-side storage, or syncing progress across devices or browsers.
- Leaderboards, achievements, badges, or level names.
- Points based on difficulty or answer time.
- A way to reset progress from the UI.

## Capabilities

### New Capabilities
- `scoring`: the rules that turn a round's answers into points and a streak, and total points into a level.
- `player-progress`: the player's saved progress (total points, best streak), when it is updated, and how unreadable saved data is handled.

### Modified Capabilities
- `quiz-round`: the end-of-round summary now shows points, streaks and level progress along with the correct and wrong counts, and the round shows running counts, points and the streak while playing.

## Impact

- **Code**: new pure modules for scoring rules, level curves and their registries, plus a progress store over `localStorage`. All are covered by Vitest tests. The round state and the round UI (`lib/quiz/round-state.ts`, `app/_components/quiz-round.tsx`) gain the running counts and the new summary.
- **APIs**: none. Scoring runs in the browser and the round endpoint is unchanged.
- **Dependencies**: none new.
- **Data**: a new `localStorage` entry holding the player's progress.
