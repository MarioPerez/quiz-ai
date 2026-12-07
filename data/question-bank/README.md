# Question bank

Pre-verified questions that the app serves when `QUIZ_AI_SOURCE` is unset or `local`.
See `openspec/changes/add-local-question-bank/` (or the archived `question-bank` spec) for the rules.

- `topics.json` lists the topics shown to the player, in order: `[{ "name", "file" }]`.
- `<slug>.json` holds one topic: metadata plus questions, each with a `check` record.

## Adding a topic

Questions are written with Claude Code (no API credits needed). Work files go in `tmp/bank/` (git-ignored).

1. **Generate.** Ask Claude Code for about 30 candidate questions and save them as
   `tmp/bank/<slug>.candidates.json`:

   ```json
   {
     "topic": "Exact name shown to the player",
     "language": "es",
     "coverage": null,
     "builtWith": "Claude Code (<model id>)",
     "questions": [
       { "question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0, "explanation": "..." }
     ]
   }
   ```

   Rules for every question:
   - question up to 300 characters, 4 distinct options up to 120 each, explanation up to 600;
   - one unambiguous correct option, no "all of the above" or "none of the above";
   - written in the topic's language;
   - vary which position holds the key (the app shuffles anyway).

2. **Strip the keys.** `node scripts/bank/strip-keys.mjs <slug>` writes `tmp/bank/<slug>.unkeyed.json`
   (ids, questions and options only).

3. **Answer independently.** Start a **separate** Claude Code subagent and give it only the unkeyed file.
   It never sees the candidates file. It writes `tmp/bank/<slug>.answers.json`:
   `[{ "id": 0, "answer": "<exact option text>" }, ...]`, with `null` when no option, or more than one, is correct.

4. **Merge.** `node scripts/bank/merge.mjs <slug>` keeps only the questions whose independent answer
   equals the key, writes `data/question-bank/<slug>.json`, adds the topic to `topics.json`, and prints
   what it dropped and why.

5. **Check.** `npm test` runs `test/question-bank.test.ts` on every topic (shape, duplicates,
   at least 10 checked questions, check records consistent with the keys, time-bound wording).
   Aim for at least 20 kept questions, so rounds vary.

## Time-bound topics

The model that writes and checks the questions has a knowledge cutoff (June 2026). For topics whose facts change:

- put the period in the topic name and in `coverage`, for example
  `"Historia de la Copa del Mundo (1930–2022)"` with `"coverage": "1930–2022"`;
- never ask about "the latest", "the current" or "the most recent" anything. The integrity test rejects that wording.

## Known limit

The same model writes and checks the questions, so a mistake both share can pass. If a player spots a wrong
question, fix it in the JSON: update `correctIndex` **and** `check.answer` together. If only one of them
changes, the app discards the question.
