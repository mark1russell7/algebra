import { describe, expect, it, vi } from "vitest";
import { ONE, type Rational, ZERO, add, fromDecimal, neg, rational, sub } from "./index.ts";

/** The sum of the costs of the calls of `gcd`. Euclid on two values of `a` and `b` bits costs about `a · b` steps. */
const work = vi.hoisted(() => ({ cost: 0 }));

vi.mock("@mark1russell7/integer", async (load) => {
  const real = await load<typeof import("@mark1russell7/integer")>();
  const bits = (x: bigint): number => x.toString(16).length * 4;
  return {
    ...real,
    gcd: (a: bigint, b: bigint): bigint => {
      work.cost += bits(a) * bits(b);
      return real.gcd(a, b);
    },
  };
});

type Step = (a: Rational, b: Rational) => Rational;

/** This function gives `1 + 1/2 + ... + 1/count`, or the negative sum with `sub`. */
function harmonic(count: number, step: Step): Rational {
  let sum = ZERO;
  for (let k = 1; k <= count; k += 1) sum = step(sum, { n: 1n, d: BigInt(k) });
  return sum;
}

/** This function gives the work of a harmonic sum of `count` fractions. */
function workOf(count: number, step: Step): number {
  work.cost = 0;
  harmonic(count, step);
  return work.cost;
}

// the work has no clock, so the load of the machine does not change these results
describe("the work of a long sum", () => {
  it.each([["add", add], ["sub", sub]] as const)("grows with %s by less than five times when the count doubles", (_, step) => {
    // a gcd of the two full products gives a growth of about 8
    expect(workOf(800, step) / workOf(400, step)).toBeLessThan(5);
  });

  it("gives the exact sum", () => {
    let n = 0n;
    let d = 1n;
    for (let k = 1n; k <= 200n; k += 1n) [n, d] = [n * k + d, d * k];
    expect(harmonic(200, add)).toEqual(rational(n, d));
    expect(harmonic(200, sub)).toEqual(neg(rational(n, d)));
    expect(add(rational(1n, 6n), rational(1n, 3n))).toEqual(rational(1n, 2n));
    expect(sub(rational(5n, 6n), rational(5n, 6n))).toEqual(ZERO);
    expect(add(rational(1n, 2n), rational(1n, 2n))).toEqual(ONE);
  });
});

describe("the work of a long decimal", () => {
  it("has no gcd", () => {
    // a gcd of Euclid on a decimal of 100,000 digits needs seconds
    work.cost = 0;
    const value = fromDecimal(`0.${"1234567890".repeat(900)}5`);
    expect(work.cost).toBe(0);
    expect(value).toEqual(rational(BigInt(`${"1234567890".repeat(900)}5`), 10n ** 9001n));
  });
});
