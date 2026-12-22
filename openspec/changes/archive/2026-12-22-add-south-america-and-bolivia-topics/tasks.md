# Tasks

## 1. Geografía de Sudamérica

- [x] 1.1 Write 30 candidates in `tmp/bank/geografia-sudamerica.candidates.json` following the README and design decisions 2 and 3, run `node scripts/bank/strip-keys.mjs geografia-sudamerica`, and verify the unkeyed file has 30 questions and no `correctIndex` or `explanation`
- [x] 1.2 Have a separate subagent answer from the unkeyed file only, run `node scripts/bank/merge.mjs geografia-sudamerica`, and verify it reports at least 20 kept questions and `npm test` passes with the new topic listed

## 2. Historia de Bolivia (hasta 2009)

- [x] 2.1 Write 30 candidates in `tmp/bank/historia-bolivia.candidates.json` with `coverage` set to "hasta 2009", following the README and design decisions 1 and 3, run `node scripts/bank/strip-keys.mjs historia-bolivia`, and verify the unkeyed file has 30 questions and no `correctIndex` or `explanation`
- [x] 2.2 Have a separate subagent answer from the unkeyed file only, run `node scripts/bank/merge.mjs historia-bolivia`, and verify it reports at least 20 kept questions and `npm test` passes with the new topic listed
- [x] 2.3 Present the kept questions to the developer as a table, apply the corrections, and verify the developer approved them, at least 20 remain and `npm test` passes

## 3. Integration check

- [x] 3.1 Play one full round per new topic in the browser with the local source, and verify the list shows 5 topics, each round has 10 questions in Spanish with explanations, and the console shows no errors
- [x] 3.2 Run `npm test` and `npm run lint`, and verify zero failures and zero lint errors, showing the output

## Workflow follow-up

- Archive this change after review, with `Closes #2` in the archive commit message.
