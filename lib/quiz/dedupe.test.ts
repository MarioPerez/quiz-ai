import { describe, expect, it } from "vitest";
import { dedupe } from "./dedupe";

describe("dedupe", () => {
  it("keeps only one of two questions that differ only in case and surrounding spaces", () => {
    const items = [
      { question: "What is the capital of France?" },
      { question: "  what is the capital of france?  " },
      { question: "What is the capital of Spain?" },
    ];
    expect(dedupe(items)).toEqual([items[0], items[2]]);
  });

  it("drops questions already kept earlier", () => {
    const items = [{ question: "Q1" }, { question: "Q2" }];
    expect(dedupe(items, ["q1"])).toEqual([items[1]]);
  });
});
