// Spec: "Correct option position is not predictable". The system, not the AI,
// decides where the correct option goes.

import type { Question } from "./types";

/** Returns a number in [0, 1). Injected so tests can use a seeded source. */
export type RandomSource = () => number;

/** Cryptographically strong default random source. */
export const cryptoRandom: RandomSource = () => {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] / 2 ** 32;
};

/**
 * Fisher-Yates shuffle of the options. The option texts and which text is correct
 * never change; only their order does.
 */
export function shuffleOptions(question: Question, random: RandomSource = cryptoRandom): Question {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const options = order.map((from) => question.options[from]) as Question["options"];
  return {
    ...question,
    options,
    correctIndex: order.indexOf(question.correctIndex),
  };
}
