/**
 * The tests of the two float filters near their limits. The bound of each filter is a literal in the hot function. A
 * smaller literal gives wrong signs only for inputs near the limit, and the corpus has none of them.
 *
 * The difference `1 + 2ku - (-u)` is half way between two floats, so it has the largest relative error of a difference.
 */
import { random } from "@mark1russell7/expression";
import type { Random } from "@mark1russell7/expression";
import { describe, expect, it } from "vitest";
import * as C from "./corpus.test-helper.ts";
import type { Eight, Six } from "./corpus.test-helper.ts";
import { INCIRCLE_BOUND, INCIRCLE_UNDERFLOW_TERM, incircle, incircleExact, ORIENT_BOUND, orient2d, orient2dExact, UNDERFLOW_TERM } from "./index.ts";

const U = 2 ** -53;
const below = (rnd: Random, n: number): number => Math.floor(rnd() * n);

/** The float determinant of the orientation and the sum of its bound, with the operations of the filter. */
function orientFloat([ax, ay, bx, by, cx, cy]: Six): { det: number; sum: number } {
  const left = (ax - cx) * (by - cy);
  const right = (ay - cy) * (bx - cx);
  return { det: left - right, sum: Math.abs(left + right) };
}

/** The float determinant of the in-circle test, its permanent and the sum of the lifts, with the operations of the filter. */
function incircleFloat([ax, ay, bx, by, cx, cy, dx, dy]: Eight): { det: number; permanent: number; lifts: number } {
  const [adx, bdx, cdx, ady, bdy, cdy] = [ax - dx, bx - dx, cx - dx, ay - dy, by - dy, cy - dy];
  const [alift, blift, clift] = [adx * adx + ady * ady, bdx * bdx + bdy * bdy, cdx * cdx + cdy * cdy];
  const det = alift * (bdx * cdy - cdx * bdy) + blift * (cdx * ady - adx * cdy) + clift * (adx * bdy - bdx * ady);
  const permanent =
    (Math.abs(bdx * cdy) + Math.abs(cdx * bdy)) * alift + (Math.abs(cdx * ady) + Math.abs(adx * cdy)) * blift + (Math.abs(adx * bdy) + Math.abs(bdx * ady)) * clift;
  return { det, permanent, lifts: alift + blift + clift };
}

/** Points near one line: `a` and `b` are near `(1, 1)`, and `c` is near 0. Each difference is half way between two floats. */
function orientNear(rnd: Random, scale: number): Six {
  const far = (): number => (1 + 2 * U * below(rnd, 5)) * scale;
  return [far(), far(), far(), far(), -U * scale, -U * scale];
}

/** Products near `(2k + 1) 2^-1075`, half way between two subnormal floats. */
function orientUnderflow(rnd: Random): Six {
  const scale = Math.sqrt(below(rnd, 5) + 0.5) * 2 ** -537;
  const ulp = 2 ** (Math.floor(Math.log2(scale)) - 52);
  const far = (): number => scale + (below(rnd, 5) - 2) * ulp;
  return [far(), far(), far(), far(), -ulp / 2, -ulp / 2];
}

/** Four points of the circle `x^2 + y^2 = 3x - y`. The origin is on it too, and each coordinate is a power of two. */
const ON_CIRCLE = [
  [1, 1],
  [2, 1],
  [1, -2],
  [2, -2],
] as const;

/** Points near one circle: `d` is near 0, and each difference is half way between two floats. */
function incircleNear(rnd: Random, scale: number): Eight {
  const skip = below(rnd, 4);
  const first = below(rnd, 3);
  const three = ON_CIRCLE.filter((_, i) => i !== skip);
  const far = (x: number): number => x * (1 + 2 * U * below(rnd, 6)) * scale;
  const [a, b, c] = [0, 1, 2].map((i) => (three[(first + i) % 3] as readonly [number, number]).map(far)) as [number[], number[], number[]];
  const near = (): number => (rnd() < 0.5 ? U : -U) * scale;
  return [...a, ...b, ...c, near(), near()] as Eight;
}

describe("the filter of orient2d near its limit", () => {
  it("is right where the float sign is wrong at 2u of the sum", () => {
    const p: Six = [1 + 4 * U, 1 + 2 * U, 1 + 6 * U, 1 + 4 * U, -U, -U];
    const { det, sum } = orientFloat(p);
    expect(Math.abs(det) / sum).toBeGreaterThan(1.9 * U);
    expect(Math.sign(det)).not.toBe(orient2dExact(...p));
    expect(orient2dExact(...p)).toBe(C.orientOracle(...p));
    expect(orient2d(...p)).toEqual({ sign: orient2dExact(...p), stage: "exact" });
  });

  it.each([1, 2 ** -400, 2 ** 400])("gives the exact sign for points near a line, with the scale %s", (scale) => {
    const rnd = random(401);
    let wrong = 0;
    let worst = 0;
    for (let i = 0; i < C.RUNS; i++) {
      const p = orientNear(rnd, scale);
      const exact = orient2dExact(...p);
      expect(orient2d(...p).sign, `orient2d(${p.join(", ")})`).toBe(exact);
      const { det, sum } = orientFloat(p);
      if (det === 0 || Math.sign(det) === exact) continue;
      wrong++;
      worst = Math.max(worst, Math.abs(det) / sum / U);
    }
    // The family must reach the limit, or the comparison shows nothing.
    expect(wrong).toBeGreaterThan(0);
    expect(worst).toBeGreaterThan(1.9);
  });

  it("gives the exact sign for products near the smallest float", () => {
    const rnd = random(402);
    let wrong = 0;
    for (let i = 0; i < 4 * C.RUNS; i++) {
      const p = orientUnderflow(rnd);
      const exact = orient2dExact(...p);
      expect(orient2d(...p).sign, `orient2d(${p.join(", ")})`).toBe(exact);
      const { det } = orientFloat(p);
      if (det !== 0 && Math.sign(det) !== exact) wrong++;
    }
    expect(wrong).toBeGreaterThan(0);
  });

  it("decides in the filter only above the two constants of the bound", () => {
    const rnd = random(403);
    const seen = { filter: 0, exact: 0 };
    for (let i = 0; i < C.RUNS; i++) {
      // With c = 0 and bx = by = 1, the float determinant is `ax - ay`, from 0 to 8 units of 2u.
      const ax = 1 + 2 * U * below(rnd, 2 ** 20);
      const p: Six = [ax, ax + 2 * U * (below(rnd, 17) - 8), 1, 1, 0, 0];
      const { det, sum } = orientFloat(p);
      const { stage } = orient2d(...p);
      if (det !== 0) expect(stage, `orient2d(${p.join(", ")})`).toBe(Math.abs(det) > ORIENT_BOUND * sum + UNDERFLOW_TERM ? "filter" : "exact");
      seen[stage]++;
    }
    expect(seen.filter).toBeGreaterThan(C.RUNS / 10);
    expect(seen.exact).toBeGreaterThan(C.RUNS / 10);
  });

  it("has the two constants as its literals, to the last steps", () => {
    // One step of u separates the two inputs, and a bound of 3u with no second term decides both in the filter.
    expect(orient2d(1 - 8 * U, 1 - 14 * U, 1, 1, 0, 0)).toEqual({ sign: 1, stage: "exact" });
    expect(orient2d(1 - 9 * U, 1 - 15 * U, 1, 1, 0, 0)).toEqual({ sign: 1, stage: "filter" });
    // The determinant is 32 and 33 times the smallest float, and the underflow term is 32 times that float.
    expect(orient2d(UNDERFLOW_TERM, 0, 1, 1, 0, 0)).toEqual({ sign: 1, stage: "exact" });
    expect(orient2d(UNDERFLOW_TERM + Number.MIN_VALUE, 0, 1, 1, 0, 0)).toEqual({ sign: 1, stage: "filter" });
  });
});

describe("the filter of incircle near its limit", () => {
  // A search found this input: the float determinant is 3u times the permanent, and its sign is wrong.
  const FOUND: Eight = [2.000000021142325, -1.9999999998297635, 1.0000001014299444, -2.000000055067232, 1.0000000291181448, 0.999999977507345, 1.1102229955675522e-16, 1.1102230266698036e-16];

  it("is right where the float sign is wrong at 3u of the permanent", () => {
    const { det, permanent } = incircleFloat(FOUND);
    expect(Math.abs(det) / permanent).toBeGreaterThan(2.99 * U);
    expect(Math.sign(det)).not.toBe(incircleExact(...FOUND));
    expect(incircleExact(...FOUND)).toBe(C.incircleOracle(...FOUND));
    expect(incircle(...FOUND)).toEqual({ sign: incircleExact(...FOUND), stage: "exact" });
  });

  it.each([
    ["1", () => 1],
    ["2^-200", () => 2 ** -200],
    ["2^200", () => 2 ** 200],
    // The determinant is then near the smallest float, and its products underflow.
    ["2^-268 to 2^-267", (rnd: Random) => (1 + rnd()) * 2 ** -268],
  ])("gives the exact sign for points near a circle, with the scale %s", (_, scale) => {
    const rnd = random(404);
    let wrong = 0;
    for (let i = 0; i < C.RUNS; i++) {
      const p = incircleNear(rnd, scale(rnd));
      const exact = incircleExact(...p);
      expect(incircle(...p).sign, `incircle(${p.join(", ")})`).toBe(exact);
      const { det } = incircleFloat(p);
      if (det !== 0 && Math.sign(det) !== exact) wrong++;
    }
    expect(wrong).toBeGreaterThan(0);
  });

  it("decides in the filter only above the two constants of the bound", () => {
    const rnd = random(405);
    const seen = { filter: 0, exact: 0 };
    for (let i = 0; i < C.RUNS; i++) {
      // With d = 0, the float determinant is near `-(j + e) u`, and the permanent is near 2.
      const p: Eight = [1 - below(rnd, 20) * U, 0, 0, 1 - below(rnd, 20) * U, 1 - below(rnd, 4) * U, (1 + below(rnd, 40)) * U, 0, 0];
      const { det, permanent, lifts } = incircleFloat(p);
      const { stage } = incircle(...p);
      const bound = INCIRCLE_BOUND * permanent + INCIRCLE_UNDERFLOW_TERM * (lifts + 1);
      expect(stage, `incircle(${p.join(", ")})`).toBe(Math.abs(det) > bound ? "filter" : "exact");
      seen[stage]++;
    }
    expect(seen.filter).toBeGreaterThan(C.RUNS / 10);
    expect(seen.exact).toBeGreaterThan(C.RUNS / 10);
  });

  it("has the two constants as its literals, to the last steps", () => {
    // The determinants are on the two sides of the bound, less than 2e-15 of it apart.
    expect(incircle(1 - 3 * U, 0, 0, 1 - 19 * U, 1, 23 * U, 0, 0).stage).toBe("exact");
    expect(incircle(1 - 3 * U, 0, 0, 1 - 19 * U, 1 - U, 22 * U, 0, 0).stage).toBe("filter");
    // The determinant is 8 t^4: twice the underflow term at the first t, and below it at the second one.
    const at = (x: number, y: number): string => incircle(0, 0, 2 * x, 0, 0, 2 * y, x, y).stage;
    expect(at(2 ** -256, 2 ** -256)).toBe("filter");
    expect(at(2 ** -256, 2 ** -257)).toBe("exact");
  });
});
