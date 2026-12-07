import { describe, expect, it } from "vitest";
import { AiUnavailableError } from "@/lib/quiz/types";
import { createBankReader } from "./load";
import { bankQuestion, bankTopic, writeBank } from "./test-fixtures";

describe("createBankReader", () => {
  it("lists topic names from the index, in order", async () => {
    const dir = await writeBank({
      "linux.json": bankTopic("Linux", [bankQuestion(1)]),
      "sistema-solar.json": bankTopic("Sistema Solar", [bankQuestion(2)]),
    });
    expect(await createBankReader(dir).listTopics()).toEqual(["Linux", "Sistema Solar"]);
  });

  it("loads a topic by its exact name", async () => {
    const dir = await writeBank({ "linux.json": bankTopic("Linux", [bankQuestion(1)]) });
    const topic = await createBankReader(dir).loadTopic("Linux");
    expect(topic?.questions).toHaveLength(1);
  });

  it("returns null for a topic that is not in the index", async () => {
    const dir = await writeBank({ "linux.json": bankTopic("Linux", [bankQuestion(1)]) });
    expect(await createBankReader(dir).loadTopic("Volcanes")).toBeNull();
  });

  it("raises AiUnavailableError for a corrupted topic file", async () => {
    const dir = await writeBank({ "linux.json": "{ not json" }, [
      { name: "Linux", file: "linux.json" },
    ]);
    await expect(createBankReader(dir).loadTopic("Linux")).rejects.toBeInstanceOf(
      AiUnavailableError,
    );
  });

  it("raises AiUnavailableError when the index is missing", async () => {
    await expect(createBankReader("Z:/no/such/bank").listTopics()).rejects.toBeInstanceOf(
      AiUnavailableError,
    );
  });
});
