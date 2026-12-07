// Step 2 of the bank build (data/question-bank/README.md).
// Reads tmp/bank/<slug>.candidates.json and writes tmp/bank/<slug>.unkeyed.json,
// which holds only ids, question texts and options: no correctIndex, no explanation.
// The independent checker receives only this file.
//
// Usage: node scripts/bank/strip-keys.mjs <slug>

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: node scripts/bank/strip-keys.mjs <slug>   (lowercase, digits, dashes)");
  process.exit(1);
}

const dir = path.join(process.cwd(), "tmp", "bank");
const candidates = JSON.parse(await readFile(path.join(dir, `${slug}.candidates.json`), "utf8"));

const unkeyed = {
  topic: candidates.topic,
  language: candidates.language,
  questions: candidates.questions.map((q, id) => ({ id, question: q.question, options: q.options })),
};

const out = path.join(dir, `${slug}.unkeyed.json`);
await writeFile(out, JSON.stringify(unkeyed, null, 2) + "\n");
console.log(`Wrote ${unkeyed.questions.length} unkeyed questions to ${path.relative(process.cwd(), out)}`);
