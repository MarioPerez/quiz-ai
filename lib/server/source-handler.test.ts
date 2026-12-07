import { describe, expect, it } from "vitest";
import { createSourceHandler } from "./source-handler";

describe("source handler", () => {
  it("lists the bank topic names in local mode", async () => {
    const response = await createSourceHandler({
      getSource: () => "local",
      listTopics: async () => ["Sistema Solar", "Linux"],
    })();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ source: "local", topics: ["Sistema Solar", "Linux"] });
  });

  it("reports live mode without topics and without reading the bank", async () => {
    let read = false;
    const response = await createSourceHandler({
      getSource: () => "claude",
      listTopics: async () => {
        read = true;
        return [];
      },
    })();
    expect(await response.json()).toEqual({ source: "claude" });
    expect(read).toBe(false);
  });

  it("answers 503 when the bank index cannot be read", async () => {
    const response = await createSourceHandler({
      getSource: () => "local",
      listTopics: async () => {
        throw new Error("missing index");
      },
    })();
    expect(response.status).toBe(503);
  });
});
