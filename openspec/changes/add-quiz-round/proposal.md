# Proposal

## Why

Quiz AI has no playable experience yet: the app is still the starter page. A single-player round (pick a topic, answer 10 AI-generated multiple-choice questions, learn from an explanation after each one) is the core loop every later feature (scoring, streaks, levels) builds on. Because AI-generated content can be malformed or factually wrong, the round must only ever show questions that passed validation.

## What Changes

- New topic picker: the player types a free-text topic (length-limited) and starts a round.
- New server-side question generation using Claude. The topic is passed as quoted data, never as instructions, to resist prompt injection.
- Questions, options and explanations are written in the language of the topic (a topic in Spanish produces a quiz in Spanish). The interface itself stays in one language.
- Generation over-requests (about 14 candidates) so normal rejections still leave 10 valid questions.
- New two-stage validation for every candidate question before it can be shown:
  - **Shape check** (deterministic code): exactly 4 options, no duplicate options, exactly one correct option with an in-range index, non-empty question and explanation, and length limits respected.
  - **Fact check** (second Claude call): an independent model answers each question without seeing the key. A question whose answer does not match the stated correct option is discarded, not repaired.
- If fewer than 10 questions survive, the missing ones are regenerated and validated again, at most once.
- New play flow: one question at a time. After the player answers, the choice locks and the screen shows whether it was correct, the correct option, and the explanation. A "Next" action moves on.
- New end-of-round summary showing the count of correct answers (for example "7/10 correct"). This is a count, not points.
- A loading state with progress while generation and validation run (they may take tens of seconds), with an overall time limit.
- Round state (questions, keys, answers) lives in the browser after the server delivers the 10 validated questions.

### When the AI fails or produces an incorrect question

- **Malformed question** (fails the shape check): discarded silently and replaced through over-requesting or the single regeneration pass.
- **Factually inconsistent question** (fact check disagrees with the key): discarded the same way. The fact check reduces wrong answer keys but cannot guarantee correctness. A question both models get wrong in the same way can still be shown.
- **Not enough valid questions after one regeneration pass**: the round does not start (strict mode). The player sees a clear message and a retry action. A round is never played with fewer than 10 questions.
- **API error, rate limit or timeout** (including the overall time limit): the round does not start. The player sees an error message and a retry action.
- **Claude refuses the topic** (for example, an inappropriate topic): the player is asked to choose a different topic.

### Out of scope

- Points, streaks and levels. They come in a separate scoring change. This change only counts correct answers.
- Persisting rounds or results across page reloads or sessions. Reloading mid-round loses the round.
- Anti-cheating: answer keys are visible in the browser. This is acceptable for single player with no leaderboard and must be revisited before leaderboards, rewards or multiplayer exist.
- User accounts, leaderboards, multiplayer.
- Difficulty selection, a custom question count, timed questions.
- Choosing from a curated topic list. Topics are free text only.
- Document or long-text sources (for example uploading a PDF or pasting notes) as the basis for questions. Questions come only from the AI's general knowledge of a short topic. Document sources are planned as a separate change, because they change what the fact check verifies against (the document instead of general knowledge).
- Reporting or flagging bad questions by players.

## Capabilities

### New Capabilities

- `question-generation`: producing a set of 10 validated multiple-choice questions for a topic, including the topic-handling rules, shape and fact validation, over-requesting, the regeneration limit, and the failure outcomes.
- `quiz-round`: the single-player round flow: topic entry, loading state, answering one question at a time, immediate feedback with explanation, and the end-of-round correct-answer count.

### Modified Capabilities

None.

## Impact

- **New dependency**: the Anthropic SDK (`@anthropic-ai/sdk`) for server-side Claude calls. The API key is read from an environment variable on the server and never sent to the browser.
- **New code**: a server endpoint (route handler or server action) for generation and validation, pure validation modules covered by Vitest tests, and round UI under `app/` that replaces the starter `app/page.tsx`.
- **Cost and latency**: each round needs at least two Claude calls (generate and fact check) and possibly more when regenerating. Accepted for correctness.
- **Testing**: shape validation and the round state logic are deterministic and unit-tested. Claude calls are mocked in tests.
