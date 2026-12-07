import { describe, expect, it } from "vitest";
import { acceptBankTopic } from "./topic-policy";

const reader = {
  listTopics: async () => ["Sistema Solar", "Linux"],
  loadTopic: async () => null,
};

describe("acceptBankTopic", () => {
  it("accepts an exact bank topic name", async () => {
    expect(await acceptBankTopic(reader)("Linux")).toEqual({ ok: true, topic: "Linux" });
  });

  it("rejects any other topic, including near matches", async () => {
    expect((await acceptBankTopic(reader)("Volcanes")).ok).toBe(false);
    expect((await acceptBankTopic(reader)("linux")).ok).toBe(false);
  });
});
