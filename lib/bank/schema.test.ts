import { describe, expect, it } from "vitest";
import { BankIndexSchema, BankTopicSchema } from "./schema";
import { bankQuestion, bankTopic } from "./test-fixtures";

describe("BankTopicSchema", () => {
  it("accepts a valid topic file", () => {
    const topic = bankTopic("Linux", [bankQuestion(1), bankQuestion(2)]);
    expect(BankTopicSchema.safeParse(topic).success).toBe(true);
  });

  it("rejects a file without questions", () => {
    const withoutQuestions: Record<string, unknown> = { ...bankTopic("Linux", []) };
    delete withoutQuestions.questions;
    expect(BankTopicSchema.safeParse(withoutQuestions).success).toBe(false);
  });

  it("rejects a check record without `passed`", () => {
    const broken = bankTopic("Linux", [bankQuestion(1)]) as unknown as {
      questions: Array<{ check: Record<string, unknown> }>;
    };
    delete broken.questions[0].check.passed;
    expect(BankTopicSchema.safeParse(broken).success).toBe(false);
  });
});

describe("BankIndexSchema", () => {
  it("accepts plain lowercase json file names", () => {
    expect(BankIndexSchema.safeParse([{ name: "Linux", file: "linux.json" }]).success).toBe(true);
  });

  it("rejects file names that could leave the bank folder", () => {
    expect(BankIndexSchema.safeParse([{ name: "X", file: "../secret.json" }]).success).toBe(false);
  });
});
