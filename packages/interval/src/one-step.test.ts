/**
 * The outward rounding of each operation, against the exact rationals of `@mark1russell7/rational`, and fixed cases.
 */
import * as Q from "@mark1russell7/rational";
import type { Rational } from "@mark1russell7/rational";
import { mulberry32 } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { interval as I } from "./index.ts";

/** A float of a random size and sign, with the degenerate values sometimes. */
function randomFloat(rnd: () => number): number {
  const t = rnd();
  if (t < 0.1) return Math.floor(rnd() * 19) - 9;
  if (t < 0.15) return (rnd() < 0.5 ? -1 : 1) * Number.MIN_VALUE * Math.floor(1 + rnd() * 8);
  const v = (rnd() - 0.5) * 2 ** Math.floor(rnd() * 200 - 100);
  return v === 0 ? 1 : v;
}

const q = (x: number): Rational => Q.fromFloat(x);

/** This function tells if the bounds `[lo, hi]`, which can be infinite, contain `r`. */
function encloses(lo: number, hi: number, r: Rational): boolean {
  const low = lo === -Infinity || (lo < Infinity && Q.compare(q(lo), r) <= 0);
  const high = hi === Infinity || (hi > -Infinity && Q.compare(r, q(hi)) <= 0);
  return low && high;
}

/**
 * This function tells if `[lo, hi]` contains `r` and each bound is at most one float step outside the rounding of `r`.
 * A float `r` must give the point.
 */
function isOneStep(lo: number, hi: number, r: Rational): boolean {
  const inside = Q.compare(q(lo), r) <= 0 && Q.compare(r, q(hi)) <= 0;
  const near = Q.compare(q(I.nextUp(I.nextUp(lo))), r) > 0 && Q.compare(q(I.nextDown(I.nextDown(hi))), r) < 0;
  const point = !Q.equals(q(lo), r) || lo === hi;
  return inside && near && point;
}

/** This function counts the float steps from `lo` up to `hi`, to at most `limit`. */
function steps(lo: number, hi: number, limit: number): number {
  let k = 0;
  for (let z = lo; z < hi && k <= limit; z = I.nextUp(z)) k++;
  return k;
}

describe("the outward rounding", () => {
  it("keeps an exact sum or product as a point, and moves an inexact one at most one step outward", () => {
    const rnd = mulberry32(31);
    for (let i = 0; i < 4000; i++) {
      const a = randomFloat(rnd);
      const b = randomFloat(rnd);
      const s = I.add([a, a], [b, b]) as readonly [number, number];
      if (Number.isFinite(s[0]) && Number.isFinite(s[1])) expect(isOneStep(s[0], s[1], Q.add(q(a), q(b))), `${a} + ${b}`).toBe(true);
      const p = I.mul([a, a], [b, b]) as readonly [number, number];
      const exact = Q.mul(q(a), q(b));
      expect(encloses(p[0], p[1], exact), `${a} * ${b}`).toBe(true);
      // Away from underflow and overflow the error term of TwoProduct is exact, so an exact product stays a point.
      const m = Math.abs(a * b);
      if (m > 2 ** -900 && m < 2 ** 900) expect(isOneStep(p[0], p[1], exact), `${a} * ${b}`).toBe(true);
    }
  });

  it("gives a quotient and a square root at most one step outward on each side", () => {
    const rnd = mulberry32(32);
    for (let i = 0; i < 4000; i++) {
      const a = randomFloat(rnd);
      const b = randomFloat(rnd) || 1;
      const d = I.div([a, a], [b, b]) as readonly [number, number];
      const exact = Q.div(q(a), q(b));
      expect(encloses(d[0], d[1], exact), `${a} / ${b}`).toBe(true);
      if (Number.isFinite(d[0]) && Number.isFinite(d[1])) expect(steps(d[0], d[1], 3)).toBeLessThanOrEqual(2);
      const m = Math.abs(a);
      const r = I.root([m, m], 2) as readonly [number, number];
      expect(Q.compare(Q.mul(q(r[0]), q(r[0])), q(m)) <= 0 && Q.compare(q(m), Q.mul(q(r[1]), q(r[1]))) <= 0, `sqrt ${m}`).toBe(true);
      expect(steps(r[0], r[1], 3)).toBeLessThanOrEqual(2);
    }
  });

  it("gives a root of index 3 or more within a few steps, not the bounds min(x, 1) and max(x, 1)", () => {
    expect(I.root([27, 27], 3)).toEqual([3, 3]);
    expect(I.root([-8, -8], 3)).toEqual([-2, -2]);
    expect(I.root([16, 16], 4)).toEqual([2, 2]);
    const rnd = mulberry32(33);
    for (let i = 0; i < 1000; i++) {
      const a = Math.abs(randomFloat(rnd));
      if (a < 2 ** -300 || a > 2 ** 300) continue;
      const k = 3 + Math.floor(rnd() * 4);
      const r = I.root([a, a], k) as readonly [number, number];
      const inside = Q.compare(Q.pow(q(r[0]), k), q(a)) <= 0 && Q.compare(q(a), Q.pow(q(r[1]), k)) <= 0;
      expect(inside, `root ${k} of ${a}: ${r}`).toBe(true);
      expect(steps(r[0], r[1], 9), `root ${k} of ${a}: ${r}`).toBeLessThanOrEqual(8);
    }
  });
});

describe("the fixed cases", () => {
  it("step to the next float", () => {
    expect(I.nextUp(1)).toBe(1 + Number.EPSILON);
    expect(I.nextDown(1)).toBe(1 - Number.EPSILON / 2);
    expect(I.nextUp(0)).toBe(Number.MIN_VALUE);
    expect(I.nextDown(0)).toBe(-Number.MIN_VALUE);
    expect(I.nextUp(-Number.MIN_VALUE)).toBe(-0);
    expect(I.nextUp(Number.MAX_VALUE)).toBe(Infinity);
    expect(I.nextDown(Infinity)).toBe(Number.MAX_VALUE);
  });

  it("give the empty interval for no real value", () => {
    expect(I.div([1, 1], [0, 0])).toBeNull();
    expect(I.root([-2, -1], 2)).toBeNull();
    expect(I.pow([0, 0], -1)).toBeNull();
    expect(I.div([1, 1], [-1, 1])).toEqual(I.WHOLE);
  });

  it("give exact roots as points, and cut a radicand at zero", () => {
    expect(I.root([4, 4], 2)).toEqual([2, 2]);
    expect(I.root([-4, 9], 2)).toEqual([0, 3]);
  });

  it("decide a comparison only when the intervals decide it", () => {
    expect(I.lt([0, 1], [2, 3])).toEqual([1, 1]);
    expect(I.lt([2, 3], [0, 2])).toEqual([0, 0]);
    expect(I.lt([0, 2], [1, 3])).toEqual([0, 1]);
    expect(I.eq([1, 1], [1, 1])).toEqual([1, 1]);
    expect(I.le([1, 1], [1, 1])).toEqual([1, 1]);
  });
});
