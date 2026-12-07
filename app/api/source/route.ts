import { connection } from "next/server";
import { createBankReader } from "@/lib/bank/load";
import { createSourceHandler } from "@/lib/server/source-handler";
import { getQuestionSource } from "@/lib/server/source";

const bank = createBankReader();

const handler = createSourceHandler({
  getSource: () => getQuestionSource(),
  listTopics: () => bank.listTopics(),
});

export async function GET(): Promise<Response> {
  // With Cache Components a GET handler is prerendered at build time unless it waits
  // for a request. The source setting and the bank must be read per request.
  await connection();
  return handler();
}
