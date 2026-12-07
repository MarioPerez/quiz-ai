// Test helpers: build bank questions and topic files in a temporary directory.

import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { BankQuestion, BankTopic } from "./schema";

export function bankQuestion(n: number, overrides: Partial<BankQuestion> = {}): BankQuestion {
  return {
    question: `Bank question ${n}?`,
    options: [`Right ${n}`, `Wrong A ${n}`, `Wrong B ${n}`, `Wrong C ${n}`],
    correctIndex: 0,
    explanation: `Because ${n}.`,
    check: { method: "independent-answer", answer: `Right ${n}`, passed: true },
    ...overrides,
  };
}

export function bankTopic(name: string, questions: BankQuestion[]): BankTopic {
  return {
    topic: name,
    language: "es",
    coverage: null,
    builtAt: "2026-12-07",
    builtWith: "test",
    questions,
  };
}

/** Writes topics.json plus one file per entry; raw strings are written as-is. */
export async function writeBank(
  files: Record<string, unknown>,
  index?: unknown,
): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "quiz-bank-"));
  const entries = Object.keys(files).map((file) => ({
    name: (files[file] as BankTopic | undefined)?.topic ?? file,
    file,
  }));
  await writeFile(path.join(dir, "topics.json"), JSON.stringify(index ?? entries));
  for (const [file, content] of Object.entries(files)) {
    await writeFile(
      path.join(dir, file),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return dir;
}
