// Spec: "Duplicate questions are not repeated within a round".

import { normalizeText } from "./shape-check";

/**
 * Keeps the first of any questions whose text is the same ignoring case and surrounding
 * spaces. `alreadyKept` holds texts accepted earlier (e.g. before a regeneration pass).
 */
export function dedupe<T extends { question: string }>(
  items: T[],
  alreadyKept: string[] = [],
): T[] {
  const seen = new Set(alreadyKept.map(normalizeText));
  const result: T[] = [];
  for (const item of items) {
    const key = normalizeText(item.question);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}
