/**
 * The exact oracle and the corpus of the property tests of the compiled evaluators. The corpus is the documents of
 * the seeded generator and random points. The oracle gives an enclosure of the exact value with `@mark1russell7/rational`.
 */
import * as Q from "@mark1russell7/rational";
import type { Rational } from "@mark1russell7/rational";
import { DEGENERATE_CONSTANTS, random, randomComparison, randomExpression } from "./generate.ts";
import type { Random } from "./generate.ts";
import type { Document, Expression } from "./schema.ts";

/** The environment of the process. This file is also in the source build, which has no types of Node. */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
/** The count of random documents of each property. The variable `PROPERTY_RUNS` sets it. The default is 1000. */
export const RUNS: number = Number(env["PROPERTY_RUNS"] ?? 1000);
/** The count of random points of each document. */
export const POINTS: number = 4;
export const VARS: readonly string[] = ["x", "y", "z"];
/** The time limit of a property test, in milliseconds. The exact oracle is slow on a large corpus. */
export const LONG: number = 30_000 + RUNS * 60;

// ---------------------------------------------------------------------------------------------------------------
// The exact oracle: an enclosure of the exact real value with rational ends. A root-free document gives a point.
// A root gives an interval of width 2^-PREC around the real root. "none": no real value. "unknown": the enclosure
// cannot tell (a divisor interval with zero inside, an even root of an interval with negative points).
// ---------------------------------------------------------------------------------------------------------------

export interface Enc {
  readonly lo: Rational;
  readonly hi: Rational;
}
export type Oracle = Enc | "none" | "unknown" | "large";

/** The oracle gives up on a rational with more bits than this: a deep power of a tiny constant has 10^5 bits or more. */
const LIMIT = 1n << 6000n;
const small = (r: Rational): boolean => (r.n < 0n ? -r.n : r.n) < LIMIT && r.d < LIMIT;

const PREC = 1200;
const point = (r: Rational): Enc => ({ lo: r, hi: r });
export const isPoint: (e: Enc) => boolean = (e: Enc): boolean => Q.equals(e.lo, e.hi);
const minR = (a: Rational, b: Rational): Rational => (Q.compare(a, b) <= 0 ? a : b);
const maxR = (a: Rational, b: Rational): Rational => (Q.compare(a, b) >= 0 ? a : b);
const hull = (xs: readonly Rational[]): Enc => ({ lo: xs.reduce(minR), hi: xs.reduce(maxR) });
const containsZero = (e: Enc): boolean => Q.sign(e.lo) <= 0 && Q.sign(e.hi) >= 0;

/** The integer k-th root of n >= 0, rounded down (Newton on bigint). */
/** Rational bounds of the k-th root of r >= 0: lo <= root(r) <= hi, with hi - lo <= 2^-PREC. */
function rootEnc(r: Rational, k: number): Enc {
  const scale = 1n << BigInt(PREC * k);
  const m = Q.integerRoot((r.n * scale) / r.d, k);
  const den = 1n << BigInt(PREC);
  const lo = Q.rational(m, den);
  return Q.equals(Q.pow(lo, k), r) ? point(lo) : { lo, hi: Q.rational(m + 1n, den) };
}

function signedRoot(r: Rational, k: number): Enc {
  if (Q.sign(r) >= 0) return rootEnc(r, k);
  const e = rootEnc(Q.neg(r), k);
  return { lo: Q.neg(e.hi), hi: Q.neg(e.lo) };
}

function powEnc(e: Enc, n: number): Oracle {
  if (n === 0) return point(Q.ONE);
  if (n < 0) {
    if (containsZero(e)) return isPoint(e) ? "none" : "unknown";
    const p = powEnc(e, -n) as Enc;
    return hull([Q.inverse(p.lo), Q.inverse(p.hi)]);
  }
  const ends = [Q.pow(e.lo, n), Q.pow(e.hi, n)];
  if (n % 2 === 0 && containsZero(e)) return { lo: Q.ZERO, hi: ends.reduce(maxR) };
  return hull(ends);
}

/** The values of the variables of the oracle. A rational can have more bits than a double. */
export type OraclePoint = Readonly<Record<string, number | Rational>>;

export function oracle(doc: Document, at: OraclePoint): Oracle {
  const v = oracleOf(doc, at);
  return typeof v === "string" || (small(v.lo) && small(v.hi)) ? v : "large";
}

function oracleOf(doc: Document, at: OraclePoint): Oracle {
  const many = (xs: readonly Expression[]): Enc[] | "none" | "unknown" | "large" => {
    const out: Enc[] = [];
    let unknown: "unknown" | "large" | undefined;
    for (const x of xs) {
      const v = oracle(x, at);
      if (v === "none") return "none";
      if (v === "unknown" || v === "large") unknown = unknown === "large" ? "large" : v;
      else out.push(v);
    }
    return unknown ?? out;
  };
  switch (doc.type) {
    case "num":
      return point(Q.fromFloat(doc.value));
    case "var": {
      const v = at[doc.value] as number | Rational;
      if (typeof v !== "number") return point(v);
      return Number.isFinite(v) ? point(Q.fromFloat(v)) : "none";
    }
    case "neg": {
      const v = oracle(doc.value, at);
      return typeof v === "string" ? v : { lo: Q.neg(v.hi), hi: Q.neg(v.lo) };
    }
    case "pow": {
      const v = oracle(doc.value.base, at);
      return typeof v === "string" ? v : powEnc(v, doc.value.exp);
    }
    case "root": {
      const v = oracle(doc.value.radicand, at);
      if (typeof v === "string") return v;
      const k = doc.value.index;
      if (k % 2 === 0) {
        if (Q.sign(v.hi) < 0) return "none";
        if (Q.sign(v.lo) < 0) return "unknown";
      }
      return { lo: signedRoot(v.lo, k).lo, hi: signedRoot(v.hi, k).hi };
    }
    default: {
      const vs = many(doc.value);
      if (typeof vs === "string") return vs;
      const [a, b] = vs as [Enc, Enc];
      switch (doc.type) {
        case "add":
          return vs.reduce((x, y) => ({ lo: Q.add(x.lo, y.lo), hi: Q.add(x.hi, y.hi) }));
        case "sub":
          return { lo: Q.sub(a.lo, b.hi), hi: Q.sub(a.hi, b.lo) };
        case "mul":
          return vs.reduce((x, y) => hull([Q.mul(x.lo, y.lo), Q.mul(x.lo, y.hi), Q.mul(x.hi, y.lo), Q.mul(x.hi, y.hi)]));
        case "div":
          if (containsZero(b)) return isPoint(b) ? "none" : "unknown";
          return hull([Q.div(a.lo, b.lo), Q.div(a.lo, b.hi), Q.div(a.hi, b.lo), Q.div(a.hi, b.hi)]);
        case "min":
          return vs.reduce((x, y) => ({ lo: minR(x.lo, y.lo), hi: minR(x.hi, y.hi) }));
        case "max":
          return vs.reduce((x, y) => ({ lo: maxR(x.lo, y.lo), hi: maxR(x.hi, y.hi) }));
        case "lt":
          if (Q.compare(a.hi, b.lo) < 0) return point(Q.ONE);
          if (Q.compare(a.lo, b.hi) >= 0) return point(Q.ZERO);
          return "unknown";
        case "le":
          if (Q.compare(a.hi, b.lo) <= 0) return point(Q.ONE);
          if (Q.compare(a.lo, b.hi) > 0) return point(Q.ZERO);
          return "unknown";
        case "eq":
          if (isPoint(a) && isPoint(b)) return point(Q.equals(a.lo, b.lo) ? Q.ONE : Q.ZERO);
          if (Q.compare(a.hi, b.lo) < 0 || Q.compare(b.hi, a.lo) < 0) return point(Q.ZERO);
          return "unknown";
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The corpus.
// ---------------------------------------------------------------------------------------------------------------

export function docs(seed: number, n: number = RUNS): Document[] {
  const rnd = random(seed);
  return Array.from({ length: n }, () => (rnd() < 0.2 ? randomComparison(rnd) : randomExpression(rnd)));
}

export function randomPoint(rnd: Random): Record<string, number> {
  const value = (): number => {
    const t = rnd();
    if (t < 0.25) return DEGENERATE_CONSTANTS[Math.floor(rnd() * DEGENERATE_CONSTANTS.length)] as number;
    if (t < 0.6) return Math.floor(rnd() * 19) - 9;
    return (rnd() - 0.5) * 2 ** (Math.floor(rnd() * 17) - 8);
  };
  return Object.fromEntries(VARS.map((v) => [v, value()]));
}

/** This function gives the value of a result of coeval, and it throws the error of a failed one. */
export function made<T>(r: { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: { readonly code: string; readonly reason: string } }): T {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.reason}`);
  return r.value;
}

// ---------------------------------------------------------------------------------------------------------------
// The builders of the documents of the tests.
// ---------------------------------------------------------------------------------------------------------------

type Parts = readonly [Expression, Expression, ...Expression[]];

export const n = (name: string): Expression => ({ type: "var", value: name });
export const c = (value: number): Expression => ({ type: "num", value });
export const add = (...value: Parts): Expression => ({ type: "add", value });
export const mul = (...value: Parts): Expression => ({ type: "mul", value });
export const sub = (a: Expression, b: Expression): Expression => ({ type: "sub", value: [a, b] });
export const div = (a: Expression, b: Expression): Expression => ({ type: "div", value: [a, b] });
export const pow = (base: Expression, exp: number): Expression => ({ type: "pow", value: { base, exp } });
export const root = (radicand: Expression, index: number): Expression => ({ type: "root", value: { radicand, index } });

// ---------------------------------------------------------------------------------------------------------------
// The documents whose real error comes near the bound. A literal plus half a step rounds back to the literal (ties go
// to an even float). So each half step is a whole error, and the errors of a list all have the same sign.
// ---------------------------------------------------------------------------------------------------------------

/**
 * This function gives a sum that the float program rounds to `value`. Its exact value is `value + count * 2^(e - 53)`, where
 * `2^e` is the power of two at or below `|value|`. The last bit of `value` must be zero.
 */
export function lostSteps(value: number, count: number): Expression {
  const half = 2 ** (Math.floor(Math.log2(Math.abs(value))) - 53) * Math.sign(count);
  const steps = Array.from({ length: Math.abs(count) - 1 }, () => c(half));
  return add(c(value), c(half), ...steps);
}

/** This function makes a random document whose parts have errors from 0.1 to 1 times their values. */
export function edgeDocument(rnd: Random): Document {
  const int = (low: number, high: number): number => low + Math.floor(rnd() * (high - low + 1));
  const size = (): number => (1 + 0.25 * int(0, 3)) * 2 ** int(-3, 3);
  const lost = (value: number): Expression => lostSteps(value, value === 2 ** Math.round(Math.log2(value)) || rnd() < 0.5 ? int(1, 4) : -int(1, 4));
  /** A difference of a sum and a float a few steps from it. Its float value is a few steps, and its error is near that. */
  const near = (): Expression => {
    const value = size();
    const step = 2 ** (Math.floor(Math.log2(value)) - 52);
    const other = c(value + int(1, 4) * step);
    return rnd() < 0.5 ? sub(lost(value), other) : sub(other, lost(value));
  };
  const make = (depth: number): Expression => {
    const t = rnd();
    if (depth === 0 || t < 0.2) return rnd() < 0.7 ? near() : lost(size());
    const next = (): Expression => make(depth - 1);
    if (t < 0.35) return mul(next(), next());
    if (t < 0.55) return div(next(), next());
    if (t < 0.65) return root(next(), int(2, 5));
    if (t < 0.75) return pow(next(), int(-3, 4));
    if (t < 0.85) return { type: rnd() < 0.5 ? "min" : "max", value: [next(), next()] };
    return rnd() < 0.5 ? add(next(), next()) : sub(next(), next());
  };
  if (rnd() < 0.2) {
    const value = size();
    const other = c(value + int(-4, 4) * 2 ** (Math.floor(Math.log2(value)) - 52));
    const type = (["lt", "le", "eq"] as const)[int(0, 2)] as "lt" | "le" | "eq";
    return { type, value: rnd() < 0.5 ? [lost(value), other] : [other, lost(value)] };
  }
  return make(int(0, 2));
}

/** This function tells if the float bounds `[lo, hi]`, which can be infinite, contain the enclosure `want`. */
export function encloses(lo: number, hi: number, want: Enc): boolean {
  const low = lo === -Infinity || (lo < Infinity && Q.compare(Q.fromFloat(lo), want.lo) <= 0);
  const high = hi === Infinity || (hi > -Infinity && Q.compare(want.hi, Q.fromFloat(hi)) <= 0);
  return low && high;
}
