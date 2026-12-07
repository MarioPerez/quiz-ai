import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { AiUnavailableError } from "@/lib/quiz/types";
import { BankIndexSchema, BankTopicSchema, type BankIndex, type BankTopic } from "./schema";

/**
 * Where the bank lives in the repository (design decision 2). Reads are excluded from
 * build-time file tracing (turbopackIgnore): the app runs locally, and deployment
 * bundling of the bank is a non-goal of add-local-question-bank.
 */
export const DEFAULT_BANK_DIR = path.join(process.cwd(), "data", "question-bank");

export interface BankReader {
  /** Topic names from topics.json, in file order. */
  listTopics(): Promise<string[]>;
  /** The topic's data, or null when the name is not in the index. */
  loadTopic(name: string): Promise<BankTopic | null>;
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, "utf8"));
}

/**
 * Reads the bank from disk on every call, so a hand edit shows without a restart.
 * Any read or parse error becomes AiUnavailableError ("ai_unavailable" outcome).
 */
export function createBankReader(dir: string = DEFAULT_BANK_DIR): BankReader {
  async function readIndex(): Promise<BankIndex> {
    try {
      return BankIndexSchema.parse(await readJson(path.join(/* turbopackIgnore: true */ dir, "topics.json")));
    } catch (error) {
      throw new AiUnavailableError("The question bank index cannot be read", { cause: error });
    }
  }

  return {
    async listTopics() {
      return (await readIndex()).map((entry) => entry.name);
    },
    async loadTopic(name) {
      const entry = (await readIndex()).find((e) => e.name === name);
      if (!entry) return null;
      try {
        return BankTopicSchema.parse(await readJson(path.join(/* turbopackIgnore: true */ dir, entry.file)));
      } catch (error) {
        throw new AiUnavailableError(`The bank file for "${name}" cannot be read`, {
          cause: error,
        });
      }
    },
  };
}
