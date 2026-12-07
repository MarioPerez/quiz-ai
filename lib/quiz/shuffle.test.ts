import { describe, expect, it } from "vitest";
import { shuffleOptions, type RandomSource } from "./shuffle";
import type { Question } from "./types";

/** Small deterministic PRNG (mulberry32) so results are reproducible. */
function seeded(seed: number): RandomSource {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The AI put the correct answer first, as a position-biased model might.
const question: Question = {
  question: "Which is the largest planet?",
  options: ["Jupiter", "Saturn", "Neptune", "Uranus"],
  correctIndex: 0,
  explanation: "Jupiter is the largest planet.",
};

describe("shuffleOptions", () => {
  it("keeps the same correct option text, still marked correct", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const shuffled = shuffleOptions(question, seeded(seed));
      expect(shuffled.options[shuffled.correctIndex]).toBe("Jupiter");
      expect([...shuffled.options].sort()).toEqual([...question.options].sort());
      expect(shuffled.question).toBe(question.question);
      expect(shuffled.explanation).toBe(question.explanation);
    }
  });

  it("places the correct option in all 4 positions across many seeds", () => {
    const positions = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      positions.add(shuffleOptions(question, seeded(seed)).correctIndex);
    }
    expect([...positions].sort()).toEqual([0, 1, 2, 3]);
  });

  it("does not modify the input question", () => {
    shuffleOptions(question, seeded(7));
    expect(question.options).toEqual(["Jupiter", "Saturn", "Neptune", "Uranus"]);
    expect(question.correctIndex).toBe(0);
  });

  it("works with the default crypto random source", () => {
    const shuffled = shuffleOptions(question);
    expect(shuffled.options[shuffled.correctIndex]).toBe("Jupiter");
  });
});
