import { describe, expect, it } from "vitest";
import {
  PROGRESS_KEY,
  applyRound,
  createProgressStore,
  parseProgress,
  serializeProgress,
  type StorageLike,
} from "./progress";

const fresh = { totalPoints: 0, bestStreak: 0 };

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("parseProgress", () => {
  it("reads a valid entry back unchanged", () => {
    const progress = { totalPoints: 320, bestStreak: 6 };
    expect(parseProgress(serializeProgress(progress))).toEqual(progress);
  });

  it.each([
    ["missing data", null],
    ["invalid JSON", "{not json"],
    ["not an object", "42"],
    ["null", "null"],
    ["unknown version", JSON.stringify({ version: 2, totalPoints: 10, bestStreak: 1 })],
    ["no version", JSON.stringify({ totalPoints: 10, bestStreak: 1 })],
    ["negative total", JSON.stringify({ version: 1, totalPoints: -50, bestStreak: 1 })],
    ["fractional total", JSON.stringify({ version: 1, totalPoints: 10.5, bestStreak: 1 })],
    ["string streak", JSON.stringify({ version: 1, totalPoints: 10, bestStreak: "3" })],
    ["missing streak", JSON.stringify({ version: 1, totalPoints: 10 })],
  ])("starts fresh on %s", (_, raw) => {
    expect(parseProgress(raw)).toEqual(fresh);
  });
});

describe("applyRound", () => {
  it("adds the round's points and raises the best streak", () => {
    expect(applyRound({ totalPoints: 100, bestStreak: 4 }, { points: 115, bestStreak: 6 })).toEqual({
      totalPoints: 215,
      bestStreak: 6,
    });
  });

  it("keeps a higher best streak", () => {
    expect(applyRound({ totalPoints: 0, bestStreak: 8 }, { points: 60, bestStreak: 5 }).bestStreak).toBe(8);
  });
});

describe("createProgressStore", () => {
  it("returns what was saved", () => {
    const store = createProgressStore(memoryStorage());
    store.save({ totalPoints: 215, bestStreak: 6 });
    expect(store.load()).toEqual({ totalPoints: 215, bestStreak: 6 });
  });

  it("writes the versioned entry under its key", () => {
    const storage = memoryStorage();
    createProgressStore(storage).save({ totalPoints: 60, bestStreak: 2 });
    expect(JSON.parse(storage.data[PROGRESS_KEY])).toEqual({ version: 1, totalPoints: 60, bestStreak: 2 });
  });

  it("starts fresh after unreadable data, and saves the next round over it", () => {
    const store = createProgressStore(memoryStorage({ [PROGRESS_KEY]: "garbage" }));
    const after = applyRound(store.load(), { points: 60, bestStreak: 3 });
    store.save(after);
    expect(store.load()).toEqual({ totalPoints: 60, bestStreak: 3 });
  });

  it("gives fresh progress when storage throws on read", () => {
    const store = createProgressStore({
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {},
    });
    expect(store.load()).toEqual(fresh);
  });

  it("does not throw when storage throws on write", () => {
    const store = createProgressStore({
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    });
    expect(() => store.save({ totalPoints: 10, bestStreak: 1 })).not.toThrow();
  });

  it("works without any storage", () => {
    const store = createProgressStore(undefined);
    expect(store.load()).toEqual(fresh);
    expect(() => store.save({ totalPoints: 10, bestStreak: 1 })).not.toThrow();
  });
});
