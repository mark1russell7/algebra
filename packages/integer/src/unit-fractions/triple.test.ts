import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { checkTriple, ERDOS_STRAUS, findTriple, SIERPINSKI, type Triple, type UnitFractionProblem } from "./triple.ts";

/**
 * This function finds the solution with the least x, then the least y, by a search of each x and y. For each x, the
 * rest is R = K/n − 1/x. Then z ≥ y gives R/2 ≤ 1/y < R, so y is from 1/R to 2/R.
 */
function searchEachPair(problem: UnitFractionProblem, n: bigint): Triple | undefined {
  const k = problem.numerator;
  for (let x = 1n; x * k <= 3n * n; x += 1n) {
    const top = k * x - n;
    const bottom = n * x;
    if (top <= 0n) continue;
    for (let y = x > bottom / top ? x : bottom / top + 1n; y * top <= 2n * bottom; y += 1n) {
      const rest = top * y - bottom;
      if (rest <= 0n || (bottom * y) % rest !== 0n) continue;
      const triple: Triple = [x, y, (bottom * y) / rest];
      if (checkTriple(problem, n, triple)) return triple;
    }
  }
  return undefined;
}

describe("checkTriple", () => {
  it("accepts a solution and refuses each change of it", () => {
    expect(checkTriple(ERDOS_STRAUS, 5n, [2n, 4n, 20n])).toBe(true);
    expect(checkTriple(ERDOS_STRAUS, 5n, [2n, 4n, 21n])).toBe(false);
    expect(checkTriple(ERDOS_STRAUS, 5n, [4n, 2n, 20n])).toBe(false);
    expect(checkTriple(SIERPINSKI, 2n, [1n, 1n, 2n])).toBe(true);
    expect(checkTriple({ ...SIERPINSKI, distinct: true }, 2n, [1n, 1n, 2n])).toBe(false);
    expect(checkTriple(SIERPINSKI, 0n, [1n, 1n, 2n])).toBe(false);
    expect(checkTriple(SIERPINSKI, 2n, [0n, 1n, 2n])).toBe(false);
  });
});

describe("findTriple", () => {
  it("gives the solution of a search of each x and y, for each n up to 120", () => {
    for (const problem of [ERDOS_STRAUS, SIERPINSKI, { numerator: 3n, least: 2n, distinct: true }, { numerator: 7n, least: 2n, distinct: false }]) {
      for (let n = 1n; n <= 120n; n += 1n) expect(findTriple(problem, n), `${String(problem.numerator)}/${String(n)}`).toEqual(searchEachPair(problem, n));
    }
  });

  it("finds a solution for seeded n up to 10^9", () => {
    const rnd = random(201);
    for (let i = 0; i < 300; i += 1) {
      const problem = rnd.pick([ERDOS_STRAUS, SIERPINSKI]);
      const n = BigInt(rnd.int(3, 1_000_000_000));
      const triple = findTriple(problem, n);
      expect(triple !== undefined && checkTriple(problem, n, triple), String(n)).toBe(true);
    }
  });

  it("finds no solution when none exists", () => {
    expect(findTriple(ERDOS_STRAUS, 1n)).toBeUndefined();
    expect(findTriple(ERDOS_STRAUS, 2n)).toBeUndefined();
    expect(findTriple(SIERPINSKI, 1n)).toBeUndefined();
    expect(findTriple(SIERPINSKI, 0n)).toBeUndefined();
  });
});
