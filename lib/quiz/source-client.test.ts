import { describe, expect, it } from "vitest";
import { fetchSource } from "./source-client";

const answering = (status: number, body: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe("fetchSource", () => {
  it("returns the local source with its topics", async () => {
    const info = { source: "local", topics: ["Sistema Solar", "Linux"] };
    expect(await fetchSource(answering(200, info))).toEqual({ ok: true, info });
  });

  it("returns the live source", async () => {
    expect(await fetchSource(answering(200, { source: "claude" }))).toEqual({
      ok: true,
      info: { source: "claude" },
    });
  });

  it("reports a network failure as an error", async () => {
    const failing = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    expect(await fetchSource(failing)).toEqual({ ok: false });
  });

  it("reports a 503 or an unexpected body as an error", async () => {
    expect(await fetchSource(answering(503, { error: "x" }))).toEqual({ ok: false });
    expect(await fetchSource(answering(200, { source: "local" }))).toEqual({ ok: false });
  });
});
