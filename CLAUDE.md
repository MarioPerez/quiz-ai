# Quiz AI
Gamified quiz: Claude generates questions on a topic; the player earns points and streaks.

## Commands
- Dev: npm run dev
- Test: npm test (must pass with no failures)
- Lint: npm run lint (zero errors)

## Rules
- Points, streaks and levels are plain code with tests. The AI never decides them.
- Every AI-generated question is validated before it is shown.
- Never read or edit .env*.
- Before saying "done": run npm test and npm run lint, and show the output.

## Workflow
- We use OpenSpec: no change without an approved proposal and tasks.
- All artifacts, code, comments and commit messages are in English.

## Notes
- Next.js 16 with the App Router; `app/` lives at the repo root (no `src/`).
- Read AGENTS.md for Next.js version notes before writing Next.js code.
