import { describe, expect, it } from "vitest";
import { readRoundStream, requestRound } from "./round-client";
import type { RoundAction } from "./round-state";
import type { Question } from "./types";

const question: Question = {
  question: "Q?",
  options: ["A", "B", "C", "D"],
  correctIndex: 0,
  explanation: "E.",
};

/** A stream that delivers the given chunks, split at arbitrary points. */
function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<RoundAction[]> {
  const actions: RoundAction[] = [];
  await readRoundStream(stream, (a) => actions.push(a));
  return actions;
}

describe("readRoundStream", () => {
  it("dispatches stage and round actions in order, across chunk boundaries", async () => {
    const roundLine = JSON.stringify({ type: "round", questions: [question] });
    const actions = await collect(
      streamOf(
        '{"type":"stage","stage":"generating"}\n{"type":"sta',
        'ge","stage":"verifying"}\n',
        roundLine.slice(0, 10),
        roundLine.slice(10) + "\n",
      ),
    );
    expect(actions).toEqual([
      { type: "stage", stage: "generating" },
      { type: "stage", stage: "verifying" },
      { type: "round", questions: [question] },
    ]);
  });

  it("dispatches a failed action with its outcome", async () => {
    const actions = await collect(
      streamOf('{"type":"stage","stage":"generating"}\n{"type":"failed","outcome":"timed_out"}\n'),
    );
    expect(actions).toEqual([
      { type: "stage", stage: "generating" },
      { type: "failed", outcome: "timed_out" },
    ]);
  });

  it("handles a final line without a trailing newline", async () => {
    const actions = await collect(streamOf('{"type":"failed","outcome":"topic_refused"}'));
    expect(actions).toEqual([{ type: "failed", outcome: "topic_refused" }]);
  });

  it("reports ai_unavailable when the stream ends without a final event", async () => {
    const actions = await collect(streamOf('{"type":"stage","stage":"generating"}\n'));
    expect(actions[actions.length - 1]).toEqual({ type: "failed", outcome: "ai_unavailable" });
  });
});

describe("requestRound", () => {
  it("posts the topic as JSON", async () => {
    let sent: RequestInit | undefined;
    const fakeFetch = (async (_url: string, init?: RequestInit) => {
      sent = init;
      return new Response('{"type":"failed","outcome":"timed_out"}\n');
    }) as typeof fetch;
    await requestRound("Volcanoes", () => {}, fakeFetch);
    expect(sent?.method).toBe("POST");
    expect(JSON.parse(String(sent?.body))).toEqual({ topic: "Volcanoes" });
  });

  it("reports ai_unavailable on a network error or an error status", async () => {
    const actions: RoundAction[] = [];
    await requestRound("x", (a) => actions.push(a), (async () => {
      throw new TypeError("network");
    }) as typeof fetch);
    await requestRound("x", (a) => actions.push(a), (async () =>
      new Response("{}", { status: 400 })) as typeof fetch);
    expect(actions).toEqual([
      { type: "failed", outcome: "ai_unavailable" },
      { type: "failed", outcome: "ai_unavailable" },
    ]);
  });
});
