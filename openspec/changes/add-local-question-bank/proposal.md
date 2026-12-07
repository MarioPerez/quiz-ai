# Proposal

## Why

A real round needs paid Claude API credits, and this personal learning project will not buy them. As things stand, the app cannot produce a single playable round. A local question bank, written and verified ahead of time with Claude Code (covered by the developer's existing Claude subscription), makes the app playable at zero API cost. The real Claude adapters stay in place for when credits exist.

## What Changes

- New question source setting on the server: `local` (the default) serves rounds from a question bank stored in the repository; `claude` keeps the current live generation through the Claude API.
- New question bank: one JSON file per topic, each holding about 24 questions. Every question records how it was verified. The first topics, all in Spanish:
  - Sistema Solar
  - Historia de la Copa del Mundo (1930–2022)
  - Linux
- New build-time verification. The bank is filled through Claude Code, outside the app:
  - It generates candidate questions.
  - It answers each one again independently, without seeing the key.
  - It keeps only the questions where both answers match.
  
  This moves the fact check from play time to build time. It does not remove it.
- New bank integrity test: an automated test runs the app's own shape check and duplicate check on every bank question, so a malformed bank fails `npm test`.
- In local mode, the player picks a topic from the list of bank topics instead of typing one. Live mode keeps free-text topics.
- Each round draws 10 questions at random from the topic's bank. The existing pipeline still runs on them: shape check, dedupe, option shuffle and the strict 10-question rule.
- Topics whose facts change over time are bounded to a stated period (the World Cup topic covers 1930–2022). Questions about "the latest" or "the current" anything are excluded, because the model that builds the bank has a knowledge cutoff (June 2026).

### When the AI fails or produces an incorrect question

- **No API calls are made during play in local mode**, so live AI failures (errors, rate limits, timeouts, refusals) cannot happen there.
- **A question fails the build-time fact check:** it is discarded and never written to the bank.
- **A malformed question reaches the bank** (for example through a hand edit): the integrity test fails, and the play-time shape check still discards it.
- **Fewer than 10 valid questions remain for a topic:** the round does not start, and the player sees the existing "not enough valid questions" message.
- **A wrong answer key both checks agree on:** this can still reach the bank. The same model generates and verifies the questions, so a shared mistake or a gap in its knowledge is not caught. This is the same limit live mode has. The bank is a reviewable file, so a person can correct such a question, and the integrity test then re-checks its shape.
- **The bank file is missing or unreadable:** the round does not start, and the player sees the existing "service not available" message.

### Out of scope

- Editing or extending the bank from the app UI. Topics are added by a developer with Claude Code.
- Player-supplied topics in local mode, and fuzzy matching of typed text to bank topics.
- Human review of every bank question. Only the integrity test (shape) is automated.
- Topics in more than one language. Each bank topic has one fixed language.
- Refreshing the bank automatically when facts change.
- Points, streaks and levels (separate scoring change), and document sources (separate change).
- Any change to the live Claude adapters or to the validation pipeline's rules.

## Capabilities

### New Capabilities
- `question-bank`: a local, pre-verified question source. Covers the bank file format, build-time verification, the integrity check, choosing the source, listing the topics and serving rounds from the bank.

### Modified Capabilities
- `quiz-round`: "Player starts a round from a topic" changes. In local mode the player picks from the bank's topic list instead of typing.

## Impact

- **Depends on `add-quiz-round`:** that change must be archived first, because this change modifies its `quiz-round` spec and builds on its pipeline and ports.
- **New code:** local generator and checker adapters, bank loading, a topics endpoint (or equivalent), and a topic list in the UI.
- **New data:** `data/question-bank/*.json` files.
- **Configuration:** new server-only setting `QUIZ_AI_SOURCE`, which the developer sets in `.env.local`. No new secrets. In local mode the API key is not needed.
- **Dependencies:** none new.
- **Behavior change:** with no setting, the app now runs in local mode instead of calling the API.
