import { createClaudeAdapters } from "@/lib/ai/client";
import { createRoundHandler } from "@/lib/server/round-handler";

// Above the app's own 60-second deadline, so the platform never cuts the request first.
export const maxDuration = 75;

export const POST = createRoundHandler({ createAdapters: createClaudeAdapters });
