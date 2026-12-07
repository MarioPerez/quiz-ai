import { createClaudeAdapters } from "@/lib/ai/client";
import { createBankReader } from "@/lib/bank/load";
import { createLocalAdapters } from "@/lib/bank/local-adapters";
import { acceptBankTopic } from "@/lib/bank/topic-policy";
import { createRoundHandler } from "@/lib/server/round-handler";
import { getQuestionSource } from "@/lib/server/source";

// Above the app's own 60-second deadline, so the platform never cuts the request first.
export const maxDuration = 75;

const bank = createBankReader();

// The source is read per request, so changing QUIZ_AI_SOURCE needs only a restart of `next dev`.
export async function POST(request: Request): Promise<Response> {
  const handler =
    getQuestionSource() === "claude"
      ? createRoundHandler({ createAdapters: createClaudeAdapters })
      : createRoundHandler({
          createAdapters: () => createLocalAdapters(bank),
          acceptTopic: acceptBankTopic(bank),
        });
  return handler(request);
}
