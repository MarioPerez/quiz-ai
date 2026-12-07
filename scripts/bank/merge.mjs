// Step 4 of the bank build (data/question-bank/README.md).
// Reads tmp/bank/<slug>.candidates.json and tmp/bank/<slug>.answers.json, keeps only the
// candidates whose independent answer equals the key, records the check on each kept
// question, writes data/question-bank/<slug>.json and adds the topic to topics.json.
//
// answers.json: [{ "id": 0, "answer": "<option text>" | null }, ...]
//
// Usage: node scripts/bank/merge.mjs <slug>

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error("Usage: node scripts/bank/merge.mjs <slug>   (lowercase, digits, dashes)");
  process.exit(1);
}

const normalize = (text) => String(text).trim().toLowerCase();
const tmp = path.join(process.cwd(), "tmp", "bank");
const bankDir = path.join(process.cwd(), "data", "question-bank");

const candidates = JSON.parse(await readFile(path.join(tmp, `${slug}.candidates.json`), "utf8"));
const answers = JSON.parse(await readFile(path.join(tmp, `${slug}.answers.json`), "utf8"));
const answerById = new Map(answers.map((a) => [a.id, a.answer ?? null]));

const kept = [];
const dropped = [];
candidates.questions.forEach((q, id) => {
  const answer = answerById.has(id) ? answerById.get(id) : null;
  const key = q.options?.[q.correctIndex];
  const passed = answer !== null && key !== undefined && normalize(answer) === normalize(key);
  if (passed) {
    kept.push({ ...q, check: { method: "independent-answer", answer, passed: true } });
  } else {
    dropped.push({ id, question: q.question, key, answer });
  }
});

const topicFile = {
  topic: candidates.topic,
  language: candidates.language,
  coverage: candidates.coverage ?? null,
  builtAt: new Date().toISOString().slice(0, 10),
  builtWith: candidates.builtWith,
  questions: kept,
};
await writeFile(path.join(bankDir, `${slug}.json`), JSON.stringify(topicFile, null, 2) + "\n");

const indexPath = path.join(bankDir, "topics.json");
let index = [];
try {
  index = JSON.parse(await readFile(indexPath, "utf8"));
} catch {
  // No index yet: this is the first topic.
}
if (!index.some((entry) => entry.file === `${slug}.json`)) {
  index.push({ name: candidates.topic, file: `${slug}.json` });
  await writeFile(indexPath, JSON.stringify(index, null, 2) + "\n");
}

console.log(`Kept ${kept.length}, dropped ${dropped.length} of ${candidates.questions.length} candidates.`);
for (const d of dropped) {
  console.log(`  dropped #${d.id}: key "${d.key}" vs independent answer "${d.answer}" - ${d.question}`);
}
