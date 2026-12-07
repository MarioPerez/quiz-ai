import { describe, expect, it } from "vitest";
import type { Candidate, FactChecker, QuestionGenerator, RoundEvent } from "@/lib/quiz/types";
import { createRoundHandler } from "./round-handler";

const FAKE_KEY = "sk-ant-test-fake-key-123";

function candidates(count: number): Candidate[] {
  return Array.from({ length: count }, (_, i) => ({
    question: `Question ${i}?`,
    options: [`Right ${i}`, `B ${i}`, `C ${i}`, `D ${i}`],
    correctIndex: 0,
    explanation: `Because ${i}.`,
  }));
}

function adapters(
  generate: QuestionGenerator["generate"],
): { generator: QuestionGenerator; checker: FactChecker; calls: number[] } {
  const calls: number[] = [];
  return {
    calls,
    generator: {
      generate: async (...args) => {
        calls.push(args[1]);
        return generate(...args);
      },
    },
    checker: {
      async answer(questions) {
        return questions.map((q) => q.options.findIndex((o) => o.startsWith("Right")));
      },
    },
  };
}

const post = (body: unknown) =>
  new Request("http://localhost/api/round", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function readEvents(response: Response): Promise<{ raw: string; events: RoundEvent[] }> {
  const raw = await response.text();
  const events = raw
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as RoundEvent);
  return { raw, events };
}

describe("round handler", () => {
  it("streams stage events followed by a round event", async () => {
    const fakes = adapters(async () => ({ status: "ok", candidates: candidates(14) }));
    const response = await createRoundHandler({ createAdapters: () => fakes })(
      post({ topic: "Planets" }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/x-ndjson");
    const { events } = await readEvents(response);
    expect(events.slice(0, 2)).toEqual([
      { type: "stage", stage: "generating" },
      { type: "stage", stage: "verifying" },
    ]);
    const last = events[events.length - 1];
    expect(last.type).toBe("round");
    if (last.type === "round") expect(last.questions).toHaveLength(10);
  });

  it("streams a failed event with the outcome", async () => {
    const fakes = adapters(async () => ({ status: "declined" }));
    const response = await createRoundHandler({ createAdapters: () => fakes })(
      post({ topic: "Something" }),
    );
    const { events } = await readEvents(response);
    expect(events[events.length - 1]).toEqual({ type: "failed", outcome: "topic_refused" });
  });

  it("reports timed_out when the deadline passes", async () => {
    const fakes = adapters(
      (_topic, _count, _avoid, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    const response = await createRoundHandler({ createAdapters: () => fakes, deadlineMs: 20 })(
      post({ topic: "Planets" }),
    );
    const { events } = await readEvents(response);
    expect(events[events.length - 1]).toEqual({ type: "failed", outcome: "timed_out" });
  });

  it("reports ai_unavailable when the AI client cannot be created", async () => {
    const response = await createRoundHandler({
      createAdapters: () => {
        throw new Error("missing credentials");
      },
    })(post({ topic: "Planets" }));
    const { events } = await readEvents(response);
    expect(events).toEqual([{ type: "failed", outcome: "ai_unavailable" }]);
  });

  it.each([
    ["an empty topic", { topic: "   " }],
    ["a too-long topic", { topic: "a".repeat(101) }],
    ["a missing topic", {}],
    ["a non-JSON body", "not json"],
  ])("rejects %s with a validation error and never calls the AI", async (_label, body) => {
    let created = false;
    const fakes = adapters(async () => ({ status: "ok", candidates: candidates(14) }));
    const response = await createRoundHandler({
      createAdapters: () => {
        created = true;
        return fakes;
      },
    })(post(body));

    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toBeTruthy();
    expect(created).toBe(false);
    expect(fakes.calls).toHaveLength(0);
  });

  it("never includes an AI credential in the streamed events", async () => {
    process.env.ANTHROPIC_API_KEY = FAKE_KEY;
    try {
      const fakes = adapters(async () => ({ status: "ok", candidates: candidates(14) }));
      const response = await createRoundHandler({ createAdapters: () => fakes })(
        post({ topic: "Planets" }),
      );
      const { raw } = await readEvents(response);
      expect(raw).not.toContain(FAKE_KEY);
      expect(raw).not.toContain("sk-ant");
    } finally {
      delete process.env.ANTHROPIC_API_KEY;
    }
  });
});

describe("round handler with a topic policy", () => {
  it("rejects a topic the policy refuses, with 400 and without creating adapters", async () => {
    let created = false;
    const handler = createRoundHandler({
      createAdapters: () => {
        created = true;
        return adapters(async () => ({ status: "ok", candidates: candidates(14) }));
      },
      acceptTopic: async () => ({ ok: false, error: "Please choose one of the listed topics." }),
    });
    const response = await handler(post({ topic: "Volcanes" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Please choose one of the listed topics." });
    expect(created).toBe(false);
  });

  it("answers 503 when the policy cannot run (bank index unreadable)", async () => {
    const handler = createRoundHandler({
      createAdapters: () => adapters(async () => ({ status: "ok", candidates: candidates(14) })),
      acceptTopic: async () => {
        throw new Error("index missing");
      },
    });
    expect((await handler(post({ topic: "Linux" }))).status).toBe(503);
  });
});
