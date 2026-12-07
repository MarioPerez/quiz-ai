import "server-only";
import type { SourceInfo } from "@/lib/quiz/types";
import type { QuestionSource } from "./source";

export interface SourceHandlerDeps {
  getSource: () => QuestionSource;
  listTopics: () => Promise<string[]>;
}

/** GET /api/source handler (design decision 6). Topic names only: never questions or keys. */
export function createSourceHandler(deps: SourceHandlerDeps) {
  return async function GET(): Promise<Response> {
    const headers = { "Cache-Control": "no-store" };
    if (deps.getSource() === "claude") {
      return Response.json({ source: "claude" } satisfies SourceInfo, { headers });
    }
    try {
      const topics = await deps.listTopics();
      return Response.json({ source: "local", topics } satisfies SourceInfo, { headers });
    } catch (error) {
      console.error("Could not list the bank topics:", (error as Error).message);
      return Response.json(
        { error: "The quiz service is not available right now." },
        { status: 503, headers },
      );
    }
  };
}
