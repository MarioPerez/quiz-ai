import { describe, expect, it } from "vitest";
import { levelCurveViolations } from "./contract";
import { growingCurve } from "./growing-curve";

describe("growingCurve", () => {
  it("passes the LevelCurve contract", () => {
    expect(levelCurveViolations(growingCurve)).toEqual([]);
  });

  it.each([
    [0, 1],
    [99, 1],
    [100, 2],
    [249, 2],
    [250, 3],
    [449, 3],
    [450, 4],
    [700, 5],
    [2700, 10],
  ])("gives level %i -> %i", (total, level) => {
    expect(growingCurve.levelFor(total)).toBe(level);
  });

  it("knows the next level starts at 450 for 320 points", () => {
    const level = growingCurve.levelFor(320);
    expect(level).toBe(3);
    expect(growingCurve.levelStart(level + 1)).toBe(450);
  });

  it("has no top level", () => {
    expect(growingCurve.levelFor(1_000_000)).toBeGreaterThan(100);
  });

  it.each([-50, Number.NaN, Number.POSITIVE_INFINITY])("treats %s as 0 points", (total) => {
    expect(growingCurve.levelFor(total)).toBe(1);
  });
});
