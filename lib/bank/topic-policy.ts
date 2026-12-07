import "server-only";
import type { TopicResult } from "@/lib/quiz/topic";
import type { BankReader } from "./load";

/** Spec: "Only bank topics are accepted in local mode" (exact name match). */
export function acceptBankTopic(reader: BankReader) {
  return async (raw: string): Promise<TopicResult> => {
    const topics = await reader.listTopics();
    return topics.includes(raw)
      ? { ok: true, topic: raw }
      : { ok: false, error: "Please choose one of the listed topics." };
  };
}
