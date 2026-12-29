import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { rational } from "@mark1russell7/rational";
import type { Rational } from "@mark1russell7/rational";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { interval, nextDown, nextUp } from "./index.ts";
import type { Interval } from "./index.ts";
import { holds, q } from "./laws.test-helper.ts";
import { enclose, INTERVAL_ADD, INTERVAL_MUL, INTERVALS } from "./structure.ts";

const MAX = Number.MAX_VALUE;
const MIN = Number.MIN_VALUE;

/** A rational of each size, also past the largest double and below the smallest one. */
const anyRational: fc.Arbitrary<Rational> = fc
  .tuple(fc.bigInt({ min: -(2n ** 80n), max: 2n ** 80n }), fc.bigInt({ min: 1n, max: 2n ** 80n }), fc.integer({ min: -1150, max: 1030 }))
  .map(([n, d, e]) => (e >= 0 ? rational(n << BigInt(e), d) : rational(n, d << BigInt(-e))));

describe("enclose", () => {
  it("gives a point for each double, and two adjacent doubles for each other rational", () => {
    expect(enclose(q(0.1))).toEqual([0.1, 0.1]);
    expect(enclose(rational(1n, 10n))).toEqual([nextDown(0.1), 0.1]);
    expect(enclose(rational(1n, 3n))).toEqual([1 / 3, nextUp(1 / 3)]);
    expect(enclose(rational(0n))).toEqual([0, 0]);
  });

  it("holds at the limits of the doubles", () => {
    const past = rational(q(MAX).n + 1n);
    expect(enclose(q(MAX))).toEqual([MAX, MAX]);
    expect(enclose(past)).toEqual([MAX, Infinity]);
    expect(enclose(rational(-past.n))).toEqual([-Infinity, -MAX]);
    expect(enclose(rational(10n ** 400n))).toEqual([MAX, Infinity]);
    expect(enclose(rational(-(10n ** 400n)))).toEqual([-Infinity, -MAX]);
    const tiny = rational(1n, 10n ** 400n);
    expect(enclose(tiny)).toEqual([0, MIN]);
    expect(enclose(rational(-tiny.n, tiny.d))).toEqual([-MIN, 0]);
  });

  it("contains the rational, and no smaller interval contains it", async () => {
    await fc.assert(
      fc.property(anyRational, (value) => {
        const result = enclose(value);
        const [low, high] = result as readonly [number, number];
        expect(INTERVALS.contains(result) && holds(result, value)).toBe(true);
        expect(low === high || (nextUp(low) === high && !holds([low, low], value) && !holds([high, high], value))).toBe(true);
      }),
      { seed: 7 },
    );
  });

  it("the interval of a sum and of a product is inside the result of the intervals, also past the limits", async () => {
    const inside = (x: Interval, y: Interval): boolean => x !== null && y !== null && y[0] <= x[0] && x[1] <= y[1];
    await fc.assert(
      fc.property(anyRational, anyRational, (a, b) => {
        const [x, y] = [enclose(a), enclose(b)];
        const sum = INTERVAL_ADD.op.apply(x, y);
        const product = INTERVAL_MUL.op.apply(x, y);
        expect(INTERVALS.contains(sum) && INTERVALS.contains(product)).toBe(true);
        expect(inside(enclose(rational(a.n * b.d + b.n * a.d, a.d * b.d)), sum)).toBe(true);
        expect(inside(enclose(rational(a.n * b.n, a.d * b.d)), product)).toBe(true);
      }),
      { seed: 7 },
    );
  });
});

describe("the core entry", () => {
  it("imports no package, because only the entry /structure reads the rationals", () => {
    const core = readdirSync(import.meta.dirname).filter((file) => !/\.test(?:-helper)?\.ts$/u.test(file) && file !== "structure.ts");
    expect(core).toContain("index.ts");
    for (const file of core) expect(readFileSync(join(import.meta.dirname, file), "utf8")).not.toMatch(/from "(?!\.\/)/u);
  });

  it("a product with the point 1 is wider near the smallest doubles, so the product claims no identity", () => {
    expect(interval.mul([1e-300, 1e-300], [1, 1])).toEqual([nextDown(1e-300), nextUp(1e-300)]);
    expect(INTERVAL_MUL.level).toBe("magma");
  });
});
