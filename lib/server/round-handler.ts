import "server-only";
import { prepareRound } from "@/lib/quiz/pipeline";
import type { RandomSource } from "@/lib/quiz/shuffle";
import { validateTopic, type TopicResult } from "@/lib/quiz/topic";
import type { FactChecker, QuestionGenerator, RoundEvent } from "@/lib/quiz/types";

/** Overall limit for preparing a round (spec: "timed out" after 60 seconds). */
export const ROUND_DEADLINE_MS = 60_000;

export interface RoundHandlerDeps {
  /** Built per request, so a missing credential fails one round instead of the server. */
  createAdapters: () => { generator: QuestionGenerator; checker: FactChecker };
  /**
   * Decides whether a topic may start a round. Defaults to the free-text rules
   * (validateTopic); local mode accepts only bank topic names.
   */
  acceptTopic?: (raw: string) => TopicResult | Promise<TopicResult>;
  deadlineMs?: number;
  random?: RandomSource;
}

function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * POST /api/round handler (design decision 1). Validates the topic, then streams
 * newline-delimited JSON events: stage events, then one "round" or "failed" event.
 */
export function createRoundHandler(deps: RoundHandlerDeps) {
  const deadlineMs = deps.deadlineMs ?? ROUND_DEADLINE_MS;
  const acceptTopic = deps.acceptTopic ?? validateTopic;

  return async function POST(request: Request): Promise<Response> {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "The request body must be JSON.");
    }
    const rawTopic = (body as { topic?: unknown } | null)?.topic;
    if (typeof rawTopic !== "string") return jsonError(400, "Please enter a topic.");

    // The server is the authority: an invalid topic never reaches the AI.
    let topic: TopicResult;
    try {
      topic = await acceptTopic(rawTopic);
    } catch (error) {
      console.error("Could not check the topic:", (error as Error).message);
      return jsonError(503, "The quiz service is not available right now.");
    }
    if (!topic.ok) return jsonError(400, topic.error);

    const encoder = new TextEncoder();
    const deadline = new AbortController();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: RoundEvent) => {
          try {
            controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
          } catch {
            // The client went away; nothing left to send to.
          }
        };
        const timer = setTimeout(() => deadline.abort(), deadlineMs);
        // Stop spending on the AI if the player leaves.
        request.signal.addEventListener("abort", () => deadline.abort());

        try {
          let adapters;
          try {
            adapters = deps.createAdapters();
          } catch (error) {
            console.error("Could not create the AI client:", (error as Error).message);
            send({ type: "failed", outcome: "ai_unavailable" });
            return;
          }

          const result = await prepareRound(topic.topic, {
            ...adapters,
            signal: deadline.signal,
            random: deps.random,
            onStage: (stage) => send({ type: "stage", stage }),
          });
          send(
            result.ok
              ? { type: "round", questions: result.questions }
              : { type: "failed", outcome: result.outcome },
          );
        } finally {
          clearTimeout(timer);
          try {
            controller.close();
          } catch {
            // Already closed.
          }
        }
      },
      cancel() {
        deadline.abort();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  };
}
