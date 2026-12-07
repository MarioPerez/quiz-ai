// File structure of the local question bank (design decision 1 of add-local-question-bank).
// These schemas check only the file's structure. Question rules (4 distinct options,
// lengths, index range) stay in shape-check.ts so they are never duplicated.

import { z } from "zod";

/** data/question-bank/topics.json: the list of bank topics and their files. */
export const BankIndexSchema = z.array(
  z.object({
    name: z.string().min(1),
    file: z.string().regex(/^[a-z0-9-]+\.json$/, "file must be a plain lowercase .json name"),
  }),
);

/** How a question was verified when the bank was built. */
export const BankCheckSchema = z.object({
  method: z.literal("independent-answer"),
  /** Option text chosen by the independent answer, or null when it gave none. */
  answer: z.string().nullable(),
  passed: z.boolean(),
});

export const BankQuestionSchema = z.object({
  question: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number(),
  explanation: z.string(),
  check: BankCheckSchema,
});

export const BankTopicSchema = z.object({
  topic: z.string().min(1),
  language: z.string().min(2),
  /** Period a time-sensitive topic covers, e.g. "1930–2022"; null otherwise. */
  coverage: z.string().nullable(),
  builtAt: z.string(),
  builtWith: z.string(),
  questions: z.array(BankQuestionSchema),
});

export type BankIndex = z.infer<typeof BankIndexSchema>;
export type BankQuestion = z.infer<typeof BankQuestionSchema>;
export type BankTopic = z.infer<typeof BankTopicSchema>;
