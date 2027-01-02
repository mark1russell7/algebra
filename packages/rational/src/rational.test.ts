import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ONE,
  RATIONAL_RING,
  type Rational,
  ZERO,
  abs,
  add,
  ceil,
  cmp,
  compare,
  div,
  equals,
  floor,
  fromDecimal,
  fromFloat,
  fromNumber,
  fromText,
  gcd as commonDivisor,
  inverse,
  isInteger,
  max,
  min,
  mul,
  neg,
  integerRoot,
  pow,
  rational,
  root,
  round,
  sign,
  sub,
  toNumber,
  toString,
} from "./index.ts";
import { SETTINGS, doubleArbitrary, integerArbitrary, nextDown, nextUp, rationalArbitrary, runsOf } from "./arbitrary.test-helper.ts";

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
};

/** The invariant of each rational: `d > 0`, `gcd(n, d) = 1`, and zero is `0 / 1`. */
function expectLowest(x: Rational): void {
  expect(x.d > 0n, `denominator of ${x.n}/${x.d}`).toBe(true);
  expect(gcd(x.n, x.d), `gcd of ${x.n}/${x.d}`).toBe(1n);
}

function expectSame(actual: Rational, expected: Rational): void {
  expect(toString(actual)).toBe(toString(expected));
}

/** This function examines a law on random rationals. */
async function forRationals(law: (a: Rational, b: Rational, c: Rational) => void, numRuns = SETTINGS.numRuns): Promise<void> {
  await fc.assert(fc.property(rationalArbitrary, rationalArbitrary, rationalArbitrary, (a, b, c) => {
    law(a, b, c);
  }), { ...SETTINGS, numRuns });
}

describe("the field laws", () => {
  it("keeps each result in lowest terms", async () => {
    await forRationals((a, b) => {
      for (const x of [add(a, b), sub(a, b), mul(a, b), neg(a), abs(a), floor(a), ceil(a), pow(a, 3)]) {
        expectLowest(x);
      }
      if (sign(b) !== 0) {
        expectLowest(div(a, b));
        expectLowest(inverse(b));
        expectLowest(pow(b, -2));
      }
    });
  });

  it("adds and multiplies in each order", async () => {
    await forRationals((a, b) => {
      expectSame(add(a, b), add(b, a));
      expectSame(mul(a, b), mul(b, a));
    });
  });

  it("adds and multiplies in each grouping", async () => {
    await forRationals((a, b, c) => {
      expectSame(add(add(a, b), c), add(a, add(b, c)));
      expectSame(mul(mul(a, b), c), mul(a, mul(b, c)));
    });
  });

  it("distributes the product over the sum", async () => {
    await forRationals((a, b, c) => {
      expectSame(mul(a, add(b, c)), add(mul(a, b), mul(a, c)));
      expectSame(mul(add(a, b), c), add(mul(a, c), mul(b, c)));
    });
  });

  it("has the identities 0 and 1", async () => {
    await forRationals((a) => {
      expectSame(add(a, ZERO), a);
      expectSame(mul(a, ONE), a);
      expectSame(mul(a, ZERO), ZERO);
    });
  });

  it("has an additive inverse for each value and a multiplicative inverse for each value but 0", async () => {
    await forRationals((a, b) => {
      expectSame(add(a, neg(a)), ZERO);
      expectSame(add(sub(a, b), b), a);
      if (sign(a) !== 0) expectSame(mul(a, inverse(a)), ONE);
      if (sign(b) !== 0) expectSame(mul(div(a, b), b), a);
    });
  });

  it("has a total order that agrees with sub", async () => {
    await forRationals((a, b, c) => {
      const ab = compare(a, b);
      expect(ab).toBe(sign(sub(a, b)));
      expect(compare(b, a) + ab).toBe(0);
      expect(equals(a, b)).toBe(ab === 0);
      if (ab <= 0 && compare(b, c) <= 0) expect(compare(a, c)).toBeLessThanOrEqual(0);
      // the order agrees with the sum, and with a product by a positive value
      expect(compare(add(a, c), add(b, c))).toBe(ab);
      if (sign(c) > 0) expect(compare(mul(a, c), mul(b, c))).toBe(ab);
    });
  });

  it("gives abs, sign, floor and ceil that agree with the order", async () => {
    await forRationals((a) => {
      expect(sign(abs(a))).toBe(sign(a) === 0 ? 0 : 1);
      const f = floor(a);
      const c = ceil(a);
      expect(isInteger(f) && isInteger(c)).toBe(true);
      expect(compare(f, a)).toBeLessThanOrEqual(0);
      expect(compare(a, add(f, ONE))).toBe(-1);
      expect(compare(c, a)).toBeGreaterThanOrEqual(0);
      expect(compare(sub(c, ONE), a)).toBe(-1);
      expect(equals(f, c)).toBe(isInteger(a));
    });
  });

  it("gives min and max that agree with the order", async () => {
    await forRationals((a, b) => {
      const [low, high] = [min(a, b), max(a, b)];
      expect([low, high]).toEqual(compare(a, b) <= 0 ? [a, b] : [b, a]);
    });
    const [one, other] = [rational(1n, 2n), rational(1n, 2n)];
    expect([min(one, other), max(one, other)].every((value) => value === one)).toBe(true);
  });

  it("rounds to the nearest integer, and the middle of two integers to the even one", async () => {
    const halves = [[-5n, -2n], [-3n, -2n], [-1n, 0n], [1n, 0n], [3n, 2n], [5n, 2n], [7n, 4n]] as const;
    for (const [n, expected] of halves) expect(round(rational(n, 2n))).toEqual(rational(expected));
    const half = rational(1n, 2n);
    await forRationals((a) => {
      const distance = compare(abs(sub(round(a), a)), half);
      expect(isInteger(round(a)) && distance <= 0).toBe(true);
      if (distance === 0) expect(round(a).n % 2n).toBe(0n);
      expectSame(round(neg(a)), neg(round(a)));
    });
  });

  it("keeps a chain of decimal steps exact", () => {
    const total = ["19.99", "0.01", "-5"].reduce((sum, text) => add(sum, fromDecimal(text)), ZERO);
    expect(total).toEqual(rational(15n));
    expect(toNumber(add(fromNumber(0.1), fromNumber(0.2)))).toBe(0.3);
    // (212 + 459.67) · 5/9 - 273.15 is exactly 100
    expect(sub(mul(add(rational(212n), fromDecimal("459.67")), rational(5n, 9n)), fromDecimal("273.15"))).toEqual(rational(100n));
  });

  it("raises to integer powers as repeated products", async () => {
    await forRationals((a) => {
      let product = ONE;
      for (let e = 0; e <= 4; e += 1) {
        expectSame(pow(a, e), product);
        if (sign(a) !== 0) expectSame(pow(a, -e), inverse(product));
        product = mul(product, a);
      }
    }, Math.min(SETTINGS.numRuns, 200));
  });
});

describe("the constructors", () => {
  it("normalizes the sign and the common factors", () => {
    expectSame(rational(6n, -4n), rational(-3n, 2n));
    expect(rational(0n, -5n)).toEqual({ n: 0n, d: 1n });
    expect(rational(7n)).toEqual({ n: 7n, d: 1n });
    expect(() => rational(1n, 0n)).toThrow(RangeError);
  });

  it("reads a decimal exactly", () => {
    expectSame(fromDecimal("0.0254"), rational(127n, 5000n));
    expectSame(fromDecimal("1e-9"), rational(1n, 10n ** 9n));
    expectSame(fromDecimal("-1.5E3"), rational(-1500n));
    expectSame(fromDecimal(".5"), rational(1n, 2n));
    expectSame(fromDecimal(" 3. "), rational(3n));
    expectSame(fromDecimal("+5"), rational(5n));
    expectSame(fromDecimal("+.5e+1"), rational(5n));
    expect(() => fromDecimal("abc")).toThrow(RangeError);
    expect(() => fromDecimal(".")).toThrow(RangeError);
  });

  it("gives 0 for a zero with each exponent", () => {
    for (const text of ["0e999999999", "-0.00e-999999999", `0e${"9".repeat(400)}`]) expect(fromDecimal(text)).toEqual(ZERO);
  });

  it("removes the factors 2 and 5 of a decimal", async () => {
    const digits = fc.oneof(integerArbitrary, fc.tuple(integerArbitrary, fc.nat(90), fc.nat(90)).map(([n, twos, fives]) => n * 2n ** BigInt(twos) * 5n ** BigInt(fives)));
    await fc.assert(fc.property(digits, fc.nat(80), (n, places) => {
      expect(fromDecimal(`${n}e-${places}`)).toEqual(rational(n, 10n ** BigInt(places)));
    }), SETTINGS);
  });

  it("writes only the start of a long text in an error, as JSON", () => {
    const message = (text: string): string => {
      try {
        fromDecimal(text);
      } catch (error) {
        return (error as RangeError).message;
      }
      return "no error";
    };
    expect(message("a\nb")).toBe(String.raw`not a decimal: "a\nb"`);
    expect(message("x".repeat(1_000_000)).length).toBeLessThan(100);
  });

  it("reads the text of a rational: a decimal or a quotient of two decimals", async () => {
    for (const text of ["3/4", "0.75", " 1.5 / 2 ", "75e-2", "-3/-4"]) expectSame(fromText(text), rational(3n, 4n));
    for (const text of ["", "/", "1/", "/2", "1/2/3", "a/2"]) expect(() => fromText(text), text).toThrow("not a decimal");
    expect(() => fromText("1/0")).toThrow("division by zero");
    for (const text of ["12345", "12345/2", "2/12345"]) expect(() => fromText(text, { maxDigits: 4 }), text).toThrow("more than 4 digits");
    // 6 digits are in the text, and each of the two parts of the value has 3 digits
    expect(() => fromText("123.456", { maxDigits: 5 })).toThrow("more than 5 digits");
    await forRationals((a) => expect(fromText(toString(a))).toEqual(a));
  });

  it("gives frozen constants", () => {
    expect([ONE, ZERO].every(Object.isFrozen)).toBe(true);
  });

  it("reads a number as JavaScript prints it, and a float exactly", () => {
    expectSame(fromNumber(0.1), rational(1n, 10n));
    expectSame(fromFloat(0.1), rational(3602879701896397n, 2n ** 55n));
    expectSame(fromNumber(1e21), rational(10n ** 21n));
    expect(() => fromNumber(Number.NaN)).toThrow(RangeError);
    expect(() => fromFloat(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("gives the exact value of the degenerate floats", () => {
    expectSame(fromFloat(Number.MIN_VALUE), rational(1n, 2n ** 1074n));
    expectSame(fromFloat(2 ** -1022), rational(1n, 2n ** 1022n));
    expectSame(fromFloat(-(2 ** -1022)), rational(-1n, 2n ** 1022n));
    expectSame(fromFloat(Number.MAX_VALUE), rational((2n ** 53n - 1n) * 2n ** 971n));
    expect(fromFloat(-0)).toEqual(ZERO);
    expect(fromFloat(0)).toEqual(ZERO);
    for (const x of [Number.MIN_VALUE, 2 ** -1022, Number.MAX_VALUE, -Number.MAX_VALUE, 2 ** -1022 - Number.MIN_VALUE]) {
      expect(toNumber(fromFloat(x))).toBe(x);
    }
  });

  it("gives the exact value of each random float, in lowest terms", async () => {
    await fc.assert(fc.property(doubleArbitrary, (x) => {
      // the exact value has no sign of 0
      if (x === 0) return;
      const exact = fromFloat(x);
      expectLowest(exact);
      expect(toNumber(exact)).toBe(x);
      // a power of 2 is the denominator of each double
      expect(exact.d & (exact.d - 1n)).toBe(0n);
      expectSame(fromNumber(x), fromDecimal(String(x)));
      expect(toNumber(fromNumber(x))).toBe(x);
    }), SETTINGS);
  });
});

describe("toNumber", () => {
  /** This function tells if `x` is the nearest double to `a`, with ties to even. */
  function expectNearest(a: Rational, x: number): void {
    expect(Number.isFinite(x)).toBe(true);
    const here = abs(sub(fromFloat(x), a));
    for (const other of [nextUp(x), nextDown(x)]) {
      if (!Number.isFinite(other)) continue;
      const there = abs(sub(fromFloat(other), a));
      const order = compare(here, there);
      expect(order, `${toString(a)} gives ${x}, and ${other} is nearer`).toBeLessThanOrEqual(0);
      if (order === 0) {
        // a tie goes to the double with an even last bit
        const view = new DataView(new ArrayBuffer(8));
        view.setFloat64(0, x);
        expect(view.getUint8(7) & 1).toBe(0);
      }
    }
  }

  it("gives the nearest double to each random rational", async () => {
    await forRationals((a) => expectNearest(a, toNumber(a)));
  });

  it("gives the nearest double at the scales of the subnormals and of the largest doubles", async () => {
    await fc.assert(fc.property(rationalArbitrary, fc.integer({ min: 0, max: 119 }), (a, move) => {
      if (sign(a) === 0) return;
      const tiny = mul(a, rational(1n, 2n ** BigInt(1000 + move)));
      expectNearest(tiny, toNumber(tiny));
      const big = mul(a, rational(2n ** BigInt(900 + move)));
      const x = toNumber(big);
      if (Number.isFinite(x)) expectNearest(big, x);
      else expect(compare(abs(big), fromFloat(Number.MAX_VALUE))).toBe(1);
    }), SETTINGS);
  });

  it("rounds one time when one field is a little above 2^53", () => {
    // the double of such a field is not exact, so a division of two doubles rounds two times
    for (let odd = 2n ** 53n + 1n; odd < 2n ** 53n + 200n; odd += 2n) {
      for (const small of [1n, 3n, 5n, 7n, 11n]) {
        for (const a of [rational(odd, small), rational(small, odd)]) expectNearest(a, toNumber(a));
      }
    }
  });

  it("rounds one time a little below 2^-1022, the least normal double", () => {
    // the value is a little below the middle of two subnormals: a first step to 53 bits gives the middle
    for (const count of [2n ** 51n + 1n, 2n ** 52n - 1n]) {
      const a = rational((count << 41n) + (1n << 40n) - 1n, 2n ** (1074n + 41n));
      expect(toNumber(a)).toBe(Number(count) * Number.MIN_VALUE);
      expect(toNumber(neg(a))).toBe(-Number(count) * Number.MIN_VALUE);
    }
    for (const [n, d] of [[1n, 3n], [5n, 3n], [2n ** 60n - 1n, 2n ** 60n], [2n ** 60n + 1n, 2n ** 60n]] as const) {
      const a = rational(n, d << 1022n);
      expectNearest(a, toNumber(a));
    }
  });

  it("gives -0 for a value below 0 that is too small, and 0 for 0", () => {
    const tiny = rational(1n, 2n ** 1200n);
    expect(Object.is(toNumber(tiny), 0)).toBe(true);
    expect(Object.is(toNumber(neg(tiny)), -0)).toBe(true);
    expect(Object.is(toNumber(neg(ZERO)), 0)).toBe(true);
  });

  it("rounds the edge cases of the range", () => {
    const half = 2n ** 1075n;
    // half of the least subnormal is a tie, and the tie goes to 0
    expect(toNumber(rational(1n, half))).toBe(0);
    expect(toNumber(rational(3n, 2n * half))).toBe(Number.MIN_VALUE);
    expect(toNumber(rational(half - 1n, half * half))).toBe(0);
    expect(toNumber(rational(half + 1n, half * half))).toBe(Number.MIN_VALUE);
    expect(toNumber(rational(1n, 3n * 2n ** 1073n))).toBe(Number.MIN_VALUE);
    // the midpoint of MAX_VALUE and 2^1024 is a tie, and the tie goes to 2^1024: Infinity
    const top = 2n ** 1024n - 2n ** 970n;
    expect(toNumber(rational(3n * top, 3n))).toBe(Number.POSITIVE_INFINITY);
    expect(toNumber(rational(3n * top - 1n, 3n))).toBe(Number.MAX_VALUE);
    expect(toNumber(rational(-(3n * top - 1n), 3n))).toBe(-Number.MAX_VALUE);
    expect(toNumber(rational(2n ** 2000n, 3n))).toBe(Number.POSITIVE_INFINITY);
    // 1 + 2^-53 is a tie of 1 and 1 + 2^-52, and a remainder far below the last bit breaks the tie
    const tie = add(ONE, rational(1n, 2n ** 53n));
    const far = rational(1n, 3n * 2n ** 100n);
    expect(toNumber(tie)).toBe(1);
    expect(toNumber(add(tie, far))).toBe(1 + 2 ** -52);
    expect(toNumber(sub(tie, far))).toBe(1);
    expect(toNumber(neg(add(tie, far)))).toBe(-1 - 2 ** -52);
    expect(toNumber(ZERO)).toBe(0);
    expect(toNumber(rational(1n, 3n))).toBe(1 / 3);
    expect(toNumber(rational(10n ** 30n + 1n, 10n ** 30n))).toBe(1);
  });

  it("keeps the order of the values", async () => {
    await forRationals((a, b) => {
      if (compare(a, b) <= 0) expect(toNumber(a)).toBeLessThanOrEqual(toNumber(b));
    });
  });
});

describe("the other operations", () => {
  it("refuses a zero divisor", () => {
    expect(() => div(ONE, ZERO)).toThrow(RangeError);
    expect(() => inverse(ZERO)).toThrow(RangeError);
    expect(() => pow(ZERO, -1)).toThrow(RangeError);
    expect(() => pow(ONE, 0.5)).toThrow(RangeError);
    expectSame(pow(ZERO, 0), ONE);
  });

  it("prints the fields, and the print reads back", async () => {
    expect(toString(rational(-6n, 4n))).toBe("-3/2");
    expect(toString(rational(5n))).toBe("5");
    await forRationals((a) => {
      const [n = "", d = "1"] = toString(a).split("/");
      expectSame(rational(BigInt(n), BigInt(d)), a);
    });
  });

  it("gives the greatest common divisor of two integers", async () => {
    expect(commonDivisor(0n, 0n)).toBe(0n);
    expect(commonDivisor(0n, -7n)).toBe(7n);
    expect(commonDivisor(-12n, 18n)).toBe(6n);
    await forRationals((a, b) => {
      const g = commonDivisor(a.n, b.n);
      if (g === 0n) return;
      expect(g > 0n).toBe(true);
      expect(a.n % g).toBe(0n);
      expect(b.n % g).toBe(0n);
      expect(gcd(a.n / g, b.n / g)).toBe(1n);
    });
  });

  it("gives the ring operations as one record", () => {
    expect(RATIONAL_RING).toEqual({ zero: ZERO, one: ONE, add, sub, mul, compare });
    expect(Object.isFrozen(RATIONAL_RING)).toBe(true);
    const half = rational(1n, 2n);
    const { zero, one, add: plus, sub: minus, mul: times, compare: order } = RATIONAL_RING;
    expect(minus(one, times(half, half))).toEqual(rational(3n, 4n));
    expect(plus(zero, half)).toEqual(half);
    expect(order(half, one)).toBe(-1);
  });

  it("names cmp as compare", () => {
    expect(cmp).toBe(compare);
  });
});

describe("the roots", () => {
  it("gives the floor of the k-th root of a bigint", async () => {
    await fc.assert(fc.property(fc.bigInt({ min: 0n, max: 2n ** 300n }), fc.integer({ min: 0, max: 299 }), fc.integer({ min: 1, max: 7 }), (large, drop, k) => {
      const n = large >> BigInt(drop);
      const K = BigInt(k);
      const r = integerRoot(n, k);
      expect(r ** K <= n, `root ${r} of ${n}, k ${k}`).toBe(true);
      expect((r + 1n) ** K > n, `root ${r} of ${n}, k ${k}`).toBe(true);
    }), SETTINGS);
    expect(integerRoot(0n, 3)).toBe(0n);
    expect(integerRoot(1n, 5)).toBe(1n);
    expect(integerRoot(2n ** 600n - 1n, 2)).toBe(2n ** 300n - 1n);
  });

  it("gives back each rational from its k-th power", async () => {
    await fc.assert(fc.property(rationalArbitrary, fc.integer({ min: 1, max: 7 }), (q, k) => {
      const r = root(pow(q, k), k);
      expect(r, `root of ${toString(q)}^${k}`).not.toBeNull();
      expectLowest(r as Rational);
      expectSame(r as Rational, k % 2 === 0 ? abs(q) : q);
    }), SETTINGS);
  });

  it("gives null for a root that is not rational", () => {
    expect(root(rational(2n), 2)).toBeNull();
    expect(root(rational(9n, 2n), 2)).toBeNull();
    expect(root(rational(-16n), 3)).toBeNull();
    expectSame(root(rational(27n, 8n), 3) as Rational, rational(3n, 2n));
    expectSame(root(rational(-8n), 3) as Rational, rational(-2n));
    expectSame(root(ZERO, 4) as Rational, ZERO);
  });

  it("refuses an even root of a negative value and a bad index", () => {
    expect(() => root(rational(-4n), 2)).toThrow(RangeError);
    for (const k of [0, -1, -2, 1.5, Number.NaN]) {
      for (const a of [ONE, ZERO, rational(-4n), rational(9n, 4n)]) expect(() => root(a, k), `index ${k}`).toThrow("not an index of a root");
    }
    expect(() => integerRoot(-1n, 3)).toThrow(RangeError);
  });

  it("gives an answer for an index that is larger than a power can have", () => {
    expect(root(rational(2n), 2 ** 40)).toBeNull();
    expect(root(rational(1n, 3n), 1e300)).toBeNull();
    for (const a of [ONE, ZERO]) expectSame(root(a, 1e300) as Rational, a);
  });
});

describe("the count of cases of the properties", () => {
  it("is an integer of 1 or more", () => {
    expect([runsOf(undefined), runsOf("1"), runsOf("20000")]).toEqual([1000, 1, 20_000]);
    for (const text of ["", "0", "-5", "1.5", "many"]) expect(() => runsOf(text), text).toThrow(RangeError);
  });
});
