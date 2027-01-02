import { describe, expect, it } from "vitest";
import {
  MAX_DIGITS,
  ONE,
  type Rational,
  ZERO,
  abs,
  add,
  ceil,
  compare,
  div,
  equals,
  floor,
  fromDecimal,
  fromNumber,
  inverse,
  isInteger,
  isRational,
  mul,
  neg,
  normalize,
  pow,
  rational,
  root,
  sign,
  sub,
  toNumber,
  toString,
} from "./index.ts";

/** This function makes a record that no function of the package made. */
const foreign = (n: unknown, d: unknown): Rational => ({ n, d }) as Rational;

describe("the limit of digits of fromDecimal", () => {
  it("refuses a short text with a large exponent, and names the limit", () => {
    // without the limit, each text needs seconds and many megabytes, or it ends in an error of the engine
    for (const text of ["1e200000000", "1e-200000000", "-1E+9999999999", `1e${"9".repeat(400)}`]) {
      expect(() => fromDecimal(text), text.slice(0, 20)).toThrow(`more than ${MAX_DIGITS} digits`);
    }
  });

  it("counts the digits of the text, and the digits of the value with no exponent", () => {
    expect(fromDecimal(`1e${MAX_DIGITS - 1}`).n).toBe(10n ** BigInt(MAX_DIGITS - 1));
    expect(fromDecimal(`1e-${MAX_DIGITS - 1}`).d).toBe(10n ** BigInt(MAX_DIGITS - 1));
    expect(() => fromDecimal(`1e${MAX_DIGITS}`)).toThrow(RangeError);
    expect(() => fromDecimal(`1e-${MAX_DIGITS}`)).toThrow(RangeError);
    expect(fromDecimal("7".repeat(MAX_DIGITS)).d).toBe(1n);
    // the digits after the point count one time
    expect(fromDecimal(`0.${"7".repeat(MAX_DIGITS - 1)}`).d).toBe(10n ** BigInt(MAX_DIGITS - 1));
    expect(() => fromDecimal("7".repeat(MAX_DIGITS + 1))).toThrow(RangeError);
    expect(() => fromDecimal(`0.${"7".repeat(MAX_DIGITS + 1)}`)).toThrow(RangeError);
  });

  it("takes another limit, and refuses a limit that is not one", () => {
    expect(fromDecimal("1e4", { maxDigits: 5 }).n).toBe(10_000n);
    expect(() => fromDecimal("1e5", { maxDigits: 5 })).toThrow("more than 5 digits");
    expect(fromDecimal("1e20000", { maxDigits: Number.POSITIVE_INFINITY }).n).toBe(10n ** 20_000n);
    for (const maxDigits of [0, -1, Number.NaN]) expect(() => fromDecimal("1", { maxDigits })).toThrow("not a limit");
  });

  it("reads each finite double", () => {
    for (const x of [Number.MAX_VALUE, Number.MIN_VALUE, -Number.MAX_VALUE]) expect(toNumber(fromNumber(x))).toBe(x);
  });
});

describe("a record that the package did not make", () => {
  it("is a rational only in lowest terms with a denominator above 0", () => {
    for (const value of [ZERO, ONE, rational(-6n, 4n), foreign(1n, 2n)]) expect(isRational(value)).toBe(true);
    const wrong = [foreign(2n, 4n), foreign(4n, 2n), foreign(0n, 5n), foreign(1n, -2n), foreign(1n, 0n), foreign(1, 2), foreign("1", "2")];
    for (const value of [...wrong, foreign(1n, 2), {}, null, undefined, 1n, "1/2"]) expect(isRational(value)).toBe(false);
  });

  it("gives the right answers after normalize", () => {
    const half = rational(1n, 2n);
    expect(normalize(foreign(2n, 4n))).toEqual(half);
    expect(equals(normalize(foreign(2n, 4n)), half)).toBe(true);
    expect(isInteger(normalize(foreign(4n, 2n)))).toBe(true);
    expect(toNumber(root(normalize(foreign(8n, 2n)), 2) as Rational)).toBe(2);
    const negative = normalize(foreign(1n, -2n));
    expect([sign(negative), compare(negative, ZERO), toString(floor(negative))]).toEqual([-1, -1, "-1"]);
    expect(normalize(half)).toBe(half);
  });

  it("is refused by normalize when it has no value", () => {
    expect(() => normalize(foreign(1n, 0n))).toThrow(RangeError);
    for (const value of [foreign(1, 2), foreign("1", "2"), foreign(1n, undefined), null, undefined]) {
      expect(() => normalize(value as Rational)).toThrow(TypeError);
    }
  });

  it("with plain numbers ends with an error in each function that takes a gcd", () => {
    // without the check of the type in gcd, these calls have no end
    for (const apply of [add, sub, mul, div]) expect(() => apply(foreign(1, 2), foreign(1, 3))).toThrow(TypeError);
    expect(() => rational(1 as unknown as bigint, 2 as unknown as bigint)).toThrow(TypeError);
  });

  const unary: Readonly<Record<string, (a: Rational) => unknown>> = {
    neg, abs, inverse, sign, isInteger, floor, ceil, toString, toNumber,
    pow: (a) => pow(a, 2),
    root: (a) => root(a, 1),
  };
  const binary: Readonly<Record<string, (a: Rational, b: Rational) => unknown>> = { add, sub, mul, div, compare, equals };

  it.each(Object.entries(unary))("with a denominator of 0 or less gives an error in %s", (_, apply) => {
    for (const value of [foreign(1n, -2n), foreign(1n, 0n)]) expect(() => apply(value)).toThrow("normalize");
  });

  it.each(Object.entries(binary))("with a denominator of 0 or less gives an error in %s, in each position", (_, apply) => {
    for (const value of [foreign(1n, -2n), foreign(1n, 0n)]) {
      expect(() => apply(value, ONE)).toThrow("normalize");
      expect(() => apply(ONE, value)).toThrow("normalize");
    }
  });
});
