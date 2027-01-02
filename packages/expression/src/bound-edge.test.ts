/**
 * The tests of the bounds at their edge. The random documents of the other tests have bounds much larger than their real
 * errors, so a bound that is too small by half does not show there. Here each real error is near its bound. The
 * cancellation of a sum and a near float gives a value of a few steps with an error of the same size.
 */
import * as B from "@algebra/bigfloat";
import * as Q from "@mark1russell7/rational";
import { describe, expect, it } from "vitest";
import { compileBall, compileBigfloat, compileClosures, compileInterval, compileStatic, compileTape, type Document, type Expression, NO_CLAIM, random } from "./index.ts";
import { add, c, div, edgeDocument, encloses, LONG, lostSteps, made, mul, n, type Oracle, oracle, pow, root, RUNS, sub, VARS } from "./oracle.test-helper.ts";

/** One claim of an evaluator: a float value and the bound of its error. */
interface Claim {
  readonly value: number;
  readonly error: number;
}

/** This function gives the claim of each evaluator that states a float value and a bound. */
function claims(doc: Document, at: readonly number[]): Readonly<Record<"closures" | "tape" | "ball" | "static", Claim>> {
  const closures = made(compileClosures(doc, { variables: VARS })).evaluate(at);
  const ball = made(compileBall(doc, { variables: VARS })).evaluate(at);
  return {
    closures,
    tape: made(compileTape(doc, { variables: VARS })).evaluate(at),
    ball: { value: ball.mid, error: ball.rad },
    static: { value: closures.value, error: made(compileStatic(doc, { variables: VARS })).evaluate(at).error },
  };
}

/** This function tells if a claim holds for the exact value. A claim with the error `Infinity` states nothing. */
function holds({ value, error }: Claim, want: Oracle): boolean {
  if (error === Infinity || want === "unknown" || want === "large") return true;
  if (want === "none") return false;
  const v = Q.fromFloat(value);
  const e = Q.fromFloat(error);
  return Q.compare(Q.sub(v, e), want.lo) <= 0 && Q.compare(want.hi, Q.add(v, e)) <= 0;
}

const ORIGIN = [0, 0, 0];
const ZERO = { x: 0, y: 0, z: 0 };
const U = 2 ** -53;
/** The float value is 1, and the exact value is `1 + 3u`. */
const S = lostSteps(1, 3);
/** The float value is `4u`, and the exact value is `u`. */
const FOUR = sub(c(1 + 4 * U), S);
/** The float value is `4u`, and the exact value is `7u`. */
const SEVEN = sub(S, c(1 - 4 * U));
/** The float value is `2u`, and the exact value is `-u`. */
const CROSSED = sub(c(1 + 2 * U), S);

describe("the bounds at a real error that is near them", () => {
  // The last number is the largest permitted factor from the real error to the bound. A bound of half the size then fails.
  it.each<[string, Expression, number]>([
    ["a sum", S, 1.01],
    ["a difference", sub(S, c(1)), 1.01],
    ["a product of two parts with the value zero", mul(sub(S, c(1)), sub(S, c(1))), 1.01],
    ["a product of a part and a literal", mul(FOUR, c(3)), 1.01],
    ["a square", pow(SEVEN, 2), 1.01],
    ["a quotient with an error of the divisor", div(c(1), FOUR), 1.01],
    ["a quotient with an error of the dividend", div(FOUR, c(2)), 1.01],
    ["a negative power", pow(FOUR, -1), 1.01],
    ["a square root", root(FOUR, 2), 1.6],
    ["a cube root", root(FOUR, 3), 1.9],
    ["the smallest part", { type: "min", value: [c(2), FOUR] }, 1.01],
    ["the largest part", { type: "max", value: [FOUR, c(0)] }, 1.01],
  ])("hold for %s", (_, doc, factor) => {
    const want = oracle(doc, ZERO);
    if (typeof want === "string") throw new Error(want);
    const all = claims(doc, ORIGIN);
    for (const [name, claim] of Object.entries(all)) expect(holds(claim, want), `${name}: ${JSON.stringify(claim)}`).toBe(true);
    const real = Q.toNumber(Q.abs(Q.sub(Q.fromFloat(all.closures.value), want.lo)));
    expect(all.closures.error / real).toBeLessThan(factor);
  });

  it("hold for the quotient of the review: the bound of 1 / ((2^53 + x) - 2^53) contains the error 0.3", () => {
    const doc = div(c(1), sub(add(c(2 ** 53), n("x")), c(2 ** 53)));
    const all = claims(doc, [1.25, 0, 0]);
    expect(all.closures.value).toBe(0.5);
    for (const [name, claim] of Object.entries(all)) expect(holds(claim, oracle(doc, { ...ZERO, x: 1.25 })), name).toBe(true);
  });

  it.each([2, 4])("make no claim for a root of index %d whose exact radicand is negative", (index) => {
    const doc = root(CROSSED, index);
    expect(oracle(doc, ZERO)).toBe("none");
    for (const [name, claim] of Object.entries(claims(doc, ORIGIN))) expect(claim.error, name).toBe(Infinity);
  });

  // The float sides give one answer, and the exact sides give the other one.
  const TWO = lostSteps(1, 2);
  it.each<[string, Document]>([
    ["s < 1 + 2u", { type: "lt", value: [S, c(1 + 2 * U)] }],
    ["s <= 1 + 2u", { type: "le", value: [S, c(1 + 2 * U)] }],
    ["1 + 2u <= 1 + 2u, with a float side of 1", { type: "lt", value: [TWO, c(1 + 2 * U)] }],
    ["1 + 2u = 1 + 2u, with a float side of 1", { type: "eq", value: [TWO, c(1 + 2 * U)] }],
    ["1 = 1 + 2u, with a float side of 1", { type: "eq", value: [TWO, c(1)] }],
  ])("leave the comparison %s open", (_, doc) => {
    const want = oracle(doc, ZERO);
    if (typeof want === "string") throw new Error(want);
    const all = claims(doc, ORIGIN);
    expect(Q.toNumber(want.lo)).toBe(1 - all.closures.value);
    for (const [name, claim] of Object.entries(all)) expect(claim.error, name).toBeGreaterThan(0);
  });

  it("hold on random documents whose parts have errors near their values", () => {
    const rnd = random(61);
    const counts = { cases: 0, claims: 0, near: 0, decided: 0 };
    for (let i = 0; i < 4 * RUNS; i++) {
      const doc = edgeDocument(rnd);
      const want = oracle(doc, ZERO);
      const all = claims(doc, ORIGIN);
      const box = made(compileInterval(doc, { variables: VARS })).evaluate(ORIGIN);
      const where = JSON.stringify({ doc, all, box });
      counts.cases++;
      for (const [name, claim] of Object.entries(all)) expect(holds(claim, want), `${name}: ${where}`).toBe(true);
      if (typeof want === "string") continue;
      if (box !== NO_CLAIM) expect(box !== null && encloses(box[0], box[1], want), where).toBe(true);
      const { value, error } = all.closures;
      if (!(error < Infinity)) continue;
      counts.claims++;
      if (doc.type === "lt" || doc.type === "le" || doc.type === "eq") counts.decided += error === 0 ? 1 : 0;
      else if (error < 2 * Q.toNumber(Q.abs(Q.sub(Q.fromFloat(value), want.lo)))) counts.near++;
    }
    // The family is of use only while the real error comes near the bound in many of its documents.
    expect(counts.near, JSON.stringify(counts)).toBeGreaterThan(counts.cases / 5);
    expect(counts.decided, JSON.stringify(counts)).toBeGreaterThan(0);
  }, LONG);
});

describe("the width of a result of the verb bigfloat", () => {
  // The two ends have different sizes here, so the exact width has more bits than the precision, and it rounds.
  it("is at most the error, when the exact width does not fit the precision", () => {
    const gap = sub(root(c(2), 2), root(c(2), 2));
    let rounded = 0;
    for (let precision = 3; precision <= 40; precision++) {
      const doc = add(gap, mul(n("x"), c(2 ** -precision)));
      const r = made(compileBigfloat(doc)).evaluate([Q.rational(1n, 3n)], precision);
      if (r === null || r === NO_CLAIM) throw new Error(String(r));
      const width = Q.sub(B.toRational(r.high), B.toRational(r.low));
      const side = Q.compare(width, B.toRational(r.error));
      expect(side, `${precision} bits`).toBeLessThanOrEqual(0);
      if (side < 0) rounded++;
    }
    expect(rounded).toBeGreaterThan(10);
  });
});
