# Proposal

## Why

The local question bank has only 3 topics, so the game runs out of variety quickly. Two more topics give the player new rounds at no API cost. Tracked in GitHub issue [#2](https://github.com/MarioPerez/quiz-ai/issues/2).

## What Changes

- New bank topic in Spanish: "Geografía de Sudamérica".
- New bank topic in Spanish: "Historia de Bolivia (hasta 2009)". The name states the period because the `question-bank` spec requires it for topics whose facts change over time. The period ends with the 2009 constitution.
- Each topic holds at least 20 questions that passed the independent-answer check, built with the existing procedure in `data/question-bank/README.md`.
- The developer reviews the "Historia de Bolivia (hasta 2009)" questions before they are committed, because the model is more likely to be wrong on this topic.
- The topic list in the app grows from 3 to 5 topics. No code changes.

### If the AI fails or generates an incorrect question

- **The independent answer does not match the key:** the question is dropped and never reaches the bank.
- **Fewer than 20 questions remain in a topic:** more candidates are generated and checked the same way. The topic is not committed until it reaches 20.
- **A malformed or duplicate question is stored:** `npm test` fails.
- **Both the writer and the checker share a mistake:** the question can still reach the bank. The developer's review reduces this risk for Bolivia. For geography it is accepted, and a wrong question can be corrected in the JSON file.
- **During play:** no AI request is made, so nothing new can fail.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The existing `question-bank` requirements already cover any number of topics, so this change sets `skip_specs: true`.

## Impact

- **Data:** two new files in `data/question-bank/` and two new entries in `topics.json`.
- **Code, APIs, dependencies:** none.

## Out of scope

- Topics in English or other languages.
- Changes to the existing 3 topics.
- Changes to the bank format, build scripts, integrity test or UI.
- Bolivian history after 2009.
- A way for players to report wrong questions (GitHub issue #1).
