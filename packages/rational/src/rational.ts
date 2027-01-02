/**
 * Exact rationals over `bigint`. Each value is in lowest terms, so two equal rationals have equal fields.
 * Each operation is exact. Only `toNumber` rounds, and its result is the nearest double.
 */
import { bitLength, gcd, integerRoot } from "@mark1russell7/integer";

/**
 * A rational number `n / d` over `bigint`. The denominator `d` is more than 0, and `gcd(n, d)` is 1.
 * Zero is `0 / 1`. The functions of this module make only values of this form, and their arguments must have it.
 *
 * They refuse a denominator that is not above 0. They do not look for a common factor, because that test costs a `gcd`.
 * The function `normalize` reads a record from outside, and `isRational` examines one.
 */
export interface Rational {
  /** The numerator. It has the sign of the value. */
  readonly n: bigint;
  /** The denominator. It is above 0, and it has no common factor with the numerator. */
  readonly d: bigint;
}

/** This function makes a rational from fields that are already in lowest terms, with `d > 0`. It does no check. */
const make = (n: bigint, d: bigint): Rational => ({ n, d });

/**
 * This function gives its value back, and it refuses a denominator that is not above 0. Each operation uses it. It
 * does not look for a common factor, because that test costs a `gcd`. The functions `isRational` and `normalize` do.
 */
const checked = (a: Rational): Rational => {
  if (a.d > 0n) return a;
  throw new RangeError("a rational needs a denominator above 0: read a foreign record with normalize");
};

/**
 * This function makes the rational `n / d` in lowest terms. The result is exact.
 *
 * @param n - The numerator.
 * @param d - The denominator. The default is `1n`.
 * @throws RangeError when `d` is `0n`.
 * @throws TypeError when `n` or `d` is not a `bigint`.
 */
export const rational = (n: bigint, d: bigint = 1n): Rational => {
  if (d === 0n) throw new RangeError("a rational cannot have a zero denominator");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return g === 1n ? make(n, d) : make(n / g, d / g);
};

/**
 * This function tells if a value of any type is a rational of this module. The fields `n` and `d` of a rational are of
 * the type `bigint`, `d` is above 0, and the two have no common factor.
 */
export const isRational = (value: unknown): value is Rational => {
  if (typeof value !== "object" || value === null) return false;
  const { n, d } = value as Partial<Rational>;
  return typeof n === "bigint" && typeof d === "bigint" && d > 0n && gcd(n, d) === 1n;
};

/**
 * This function reads a record `{ n, d }` that this module did not make, for example from JSON or from a literal. It
 * gives the same value in lowest terms, with a denominator above 0. A record that has this form comes back as it is.
 *
 * @throws TypeError when `n` or `d` is not a `bigint`.
 * @throws RangeError when `d` is `0n`.
 */
export const normalize = (value: Rational): Rational => {
  if (isRational(value)) return value;
  const { n, d } = (value ?? {}) as Partial<Rational>;
  if (typeof n !== "bigint" || typeof d !== "bigint") throw new TypeError("a rational needs two fields n and d of the type bigint");
  return rational(n, d);
};

/** The rational 1. The record is frozen. */
export const ONE: Rational = Object.freeze(make(1n, 1n));
/** The rational 0. The record is frozen. */
export const ZERO: Rational = Object.freeze(make(0n, 1n));

/** The options of a function that reads a text. */
export interface ReadOptions {
  /**
   * The largest count of digits that the reader accepts. The value is 1 or more, and `Infinity` is no limit. The
   * default is `MAX_DIGITS`.
   */
  readonly maxDigits?: number;
}

/** The default limit of digits of `fromDecimal` and `fromText`: 10,000. The largest and the smallest doubles need fewer than 400. */
export const MAX_DIGITS = 10_000;

/** This function gives the limit of digits of the options, and it refuses a limit that is not 1 or more. */
const digitLimit = (options: ReadOptions | undefined): number => {
  const limit = options?.maxDigits ?? MAX_DIGITS;
  if (!(limit >= 1)) throw new RangeError(`not a limit of digits: ${limit}`);
  return limit;
};

/** This function gives the JSON form of a text for an error. It cuts a long text, so an input cannot fill a log. */
const quoted = (text: string): string => JSON.stringify(text.length > 40 ? `${text.slice(0, 40)}…` : text);

/**
 * This function gives `digits / 10^places` in lowest terms. The only prime factors of the denominator are 2 and 5. So
 * the function removes these factors, and no `gcd` of two long integers is necessary.
 *
 * @param digits - A value above 0.
 */
const overPowerOfTen = (digits: bigint, places: number): Rational => {
  const twos = Math.min(places, bitLength(digits & -digits) - 1);
  let n = digits >> BigInt(twos);
  // the powers 5, 5^2, 5^4 and up come first, and then the smaller powers again, so the count of divisions is small
  const powers: bigint[] = [];
  let fives = 0;
  for (let power = 5n; fives + 2 ** powers.length <= places && n % power === 0n; power *= power) {
    n /= power;
    fives += 2 ** powers.length;
    powers.push(power);
  }
  for (let i = powers.length - 1; i >= 0; i -= 1) {
    const power = powers[i] as bigint;
    if (fives + 2 ** i <= places && n % power === 0n) {
      n /= power;
      fives += 2 ** i;
    }
  }
  return make(n, 5n ** BigInt(places - fives) << BigInt(places - twos));
};

/**
 * This function reads a decimal from its text, exactly. The text `"0.0254"` gives 127/5000, and `"1e-9"` gives 1/10^9.
 *
 * The cost grows with the count of digits of the value, and a short text can have a large exponent. Thus the reader has
 * a limit. It counts the digits of the text, and the digits of the same value with no exponent. `"1e3"` and `"1e-3"` have
 * 4 digits each. It does this before the power. The value 0 is 0 with each exponent.
 *
 * @param text - The decimal: a sign, digits with an optional point, and an optional exponent.
 * @param options - The limit of digits. The default is `MAX_DIGITS`.
 * @throws RangeError when the text is not a decimal, or when its value needs more digits than the limit.
 */
export const fromDecimal = (text: string, options?: ReadOptions): Rational => {
  const limit = digitLimit(options);
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text.trim());
  if (match === null || (match[2] === "" && (match[3] ?? "") === "")) {
    throw new RangeError(`not a decimal: ${quoted(text)}`);
  }
  const [, sign, whole = "", fraction = "", exponent = "0"] = match;
  const written = whole.length + fraction.length;
  const refuse = (): never => {
    throw new RangeError(`a decimal needs more than ${limit} digits: the option maxDigits sets the limit`);
  };
  if (written > limit) refuse();
  const digits = BigInt(`${whole}${fraction}`);
  if (digits === 0n) return ZERO;
  // an exponent past 2^53 is not exact as a number, but the limit refuses it
  const shift = Number(exponent) - fraction.length;
  if (Math.max(written + shift, 1 - shift) > limit) refuse();
  const magnitude = shift >= 0 ? make(digits * 10n ** BigInt(shift), 1n) : overPowerOfTen(digits, -shift);
  return sign === "-" ? neg(magnitude) : magnitude;
};

/**
 * This function reads the text of a rational: a decimal, or a quotient of two decimals with a slash. Thus `"3/4"`,
 * `"0.75"` and `"1.5/2"` give the same value. It reads each text of `toString` that is not past the limit of digits.
 * White space around each decimal has no effect.
 *
 * @param text - The decimal or the quotient.
 * @param options - The limit of digits of each of the two decimals. The default is `MAX_DIGITS`.
 * @throws RangeError when a part is not a decimal, when the divisor is 0, or when a part needs more digits than the limit.
 */
export const fromText = (text: string, options?: ReadOptions): Rational => {
  const slash = text.indexOf("/");
  if (slash < 0) return fromDecimal(text, options);
  return div(fromDecimal(text.slice(0, slash), options), fromDecimal(text.slice(slash + 1), options));
};

/**
 * This function reads a finite number as JavaScript prints it. That text is the shortest decimal that reads back as
 * the same number. Thus `0.1` gives 1/10, not the exact value of the double. Use `fromFloat` for the exact value.
 *
 * @throws RangeError when the number is not finite.
 */
export const fromNumber = (value: number): Rational => {
  if (!Number.isFinite(value)) throw new RangeError(`not a finite number: ${String(value)}`);
  return fromDecimal(String(value));
};

const view = new DataView(new ArrayBuffer(8));

/**
 * This function gives the exact value of a finite double. Thus `0.1` gives 3602879701896397/2^55. The value `-0`
 * gives 0.
 *
 * @throws RangeError when the number is not finite.
 */
export const fromFloat = (value: number): Rational => {
  if (!Number.isFinite(value)) throw new RangeError(`not a finite number: ${String(value)}`);
  if (Number.isSafeInteger(value)) return make(BigInt(value), 1n);
  view.setFloat64(0, value);
  const bits = view.getBigUint64(0);
  const biased = Number((bits >> 52n) & 0x7ffn);
  const fraction = bits & 0xfffffffffffffn;
  let mantissa = biased === 0 ? fraction : fraction | 0x10000000000000n;
  let exponent = (biased === 0 ? 1 : biased) - 1075;
  // the denominator is a power of 2, so the lowest terms remove the factors 2 of the mantissa
  while (exponent < 0 && (mantissa & 1n) === 0n) {
    mantissa >>= 1n;
    exponent += 1;
  }
  const n = bits >> 63n === 1n ? -mantissa : mantissa;
  return exponent >= 0 ? make(n << BigInt(exponent), 1n) : make(n, 1n << BigInt(-exponent));
};

/**
 * This function gives `an/ad + bn/bd` for two values in lowest terms. The `gcd` of the two denominators comes first, and
 * it holds each factor that the sum can lose. Thus no `gcd` of the two large products is necessary.
 */
const plus = (an: bigint, ad: bigint, bn: bigint, bd: bigint): Rational => {
  const g = gcd(ad, bd);
  if (g === 1n) return make(an * bd + bn * ad, ad * bd);
  const rest = ad / g;
  const n = an * (bd / g) + bn * rest;
  const h = gcd(n, g);
  return h === 1n ? make(n, rest * bd) : make(n / h, rest * (bd / h));
};

/** This function gives `a + b`. The result is exact. */
export const add = (a: Rational, b: Rational): Rational => plus(checked(a).n, a.d, checked(b).n, b.d);

/** This function gives `a - b`. The result is exact. */
export const sub = (a: Rational, b: Rational): Rational => plus(checked(a).n, a.d, -checked(b).n, b.d);

/** This function gives `a × b`. The result is exact. */
export const mul = (a: Rational, b: Rational): Rational =>
  rational(checked(a).n * checked(b).n, a.d * b.d);

/**
 * This function gives `a / b`. The result is exact.
 *
 * @throws RangeError when `b` is 0.
 */
export const div = (a: Rational, b: Rational): Rational => {
  if (checked(b).n === 0n) throw new RangeError("division by zero");
  return rational(checked(a).n * b.d, a.d * b.n);
};

/** This function gives `-a`. The result is exact. */
export const neg = (a: Rational): Rational => make(-checked(a).n, a.d);

/** This function gives `|a|`. The result is exact. */
export const abs = (a: Rational): Rational => (checked(a).n < 0n ? make(-a.n, a.d) : a);

/**
 * This function gives `1 / a`. The result is exact.
 *
 * @throws RangeError when `a` is 0.
 */
export const inverse = (a: Rational): Rational => {
  if (checked(a).n === 0n) throw new RangeError("division by zero");
  return a.n < 0n ? make(-a.d, -a.n) : make(a.d, a.n);
};

/**
 * This function gives `a` to an integer power. The result is exact. The power 0 of each value, 0 too, is 1. The result
 * has approximately `|exponent|` times the digits of `a`, and there is no limit. Examine an exponent from outside first.
 *
 * @throws RangeError when the exponent is not an integer, or when `a` is 0 and the exponent is less than 0.
 */
export const pow = (a: Rational, exponent: number): Rational => {
  if (!Number.isInteger(exponent)) throw new RangeError(`not an integer exponent: ${exponent}`);
  const e = BigInt(Math.abs(exponent));
  // the powers of two coprime integers are coprime, so the result needs no gcd
  const raised = make(checked(a).n ** e, a.d ** e);
  return exponent < 0 ? inverse(raised) : raised;
};

/**
 * This function gives the `k`-th root of `a` when it is a rational, and `null` when it is not. The root of a rational
 * in lowest terms is rational only when its numerator and its denominator are both `k`-th powers of integers. An odd
 * index gives the negative root of a negative value. The result is exact.
 *
 * @param a - The value.
 * @param k - An integer index of 1 or more.
 * @throws RangeError when `k` is not an integer of 1 or more, or when `k` is even and `a` is less than 0.
 */
export const root = (a: Rational, k: number): Rational | null => {
  const negative = checked(a).n < 0n;
  if (negative && k > 0 && k % 2 === 0) throw new RangeError("an even root of a negative value is not real");
  const n = negative ? -a.n : a.n;
  // integerRoot examines the index
  const rn = integerRoot(n, k);
  const K = BigInt(k);
  if (rn ** K !== n) return null;
  const rd = integerRoot(a.d, k);
  if (rd ** K !== a.d) return null;
  // the roots of two coprime integers are coprime, so the result needs no gcd
  return make(negative ? -rn : rn, rd);
};

/** This function gives -1, 0 or 1 for `a < b`, `a = b` or `a > b`. The result is exact. */
export const compare = (a: Rational, b: Rational): -1 | 0 | 1 => {
  const left = checked(a).n * checked(b).d;
  const right = b.n * a.d;
  return left < right ? -1 : left > right ? 1 : 0;
};

/**
 * This function is `compare` with its old name.
 *
 * @deprecated Use `compare`. Version 0.3.0 removes this name.
 */
export const cmp: (a: Rational, b: Rational) => -1 | 0 | 1 = compare;

/** This function gives the smaller of two values. It gives `a` when the two are equal. */
export const min = (a: Rational, b: Rational): Rational => (compare(a, b) <= 0 ? a : b);

/** This function gives the larger of two values. It gives `a` when the two are equal. */
export const max = (a: Rational, b: Rational): Rational => (compare(a, b) >= 0 ? a : b);

/**
 * The rationals as a ring with an order: `zero`, `one`, `add`, `sub`, `mul` and `compare`. Each operation is exact.
 * The record fits each interface with these fields, for example `OrderedRing` of `@mark1russell7/collections/graph`.
 * Then a generic calculation over that ring gives an exact result.
 */
export const RATIONAL_RING: {
  readonly zero: Rational;
  readonly one: Rational;
  readonly add: (a: Rational, b: Rational) => Rational;
  readonly sub: (a: Rational, b: Rational) => Rational;
  readonly mul: (a: Rational, b: Rational) => Rational;
  readonly compare: (a: Rational, b: Rational) => -1 | 0 | 1;
} = Object.freeze({ zero: ZERO, one: ONE, add, sub, mul, compare });

/** This function tells if `a = b`. Each rational is in lowest terms, so the test compares the fields. */
export const equals = (a: Rational, b: Rational): boolean => checked(a).n === checked(b).n && a.d === b.d;

/** This function gives -1, 0 or 1 for a value that is less than 0, equal to 0 or more than 0. */
export const sign = (a: Rational): -1 | 0 | 1 => (checked(a).n < 0n ? -1 : a.n > 0n ? 1 : 0);

/** This function tells if the value is an integer. */
export const isInteger = (a: Rational): boolean => checked(a).d === 1n;

/** This function gives the greatest integer that is not more than the value. The result is exact. */
export const floor = (a: Rational): Rational => {
  const whole = checked(a).n / a.d;
  return make(a.n < 0n && whole * a.d !== a.n ? whole - 1n : whole, 1n);
};

/** This function gives the least integer that is not less than the value. The result is exact. */
export const ceil = (a: Rational): Rational => neg(floor(neg(a)));

/** This function gives the nearest integer. A value in the middle of two integers gives the even one, as `toNumber` does. */
export const round = (a: Rational): Rational => {
  const below = floor(a);
  const twice = 2n * (a.n - below.n * a.d);
  const up = twice > a.d || (twice === a.d && (below.n & 1n) === 1n);
  return up ? make(below.n + 1n, 1n) : below;
};

/** This function gives the text `"n/d"`, or `"n"` for an integer. The text is exact, and `fromText` reads it. */
export const toString = (a: Rational): string => (checked(a).d === 1n ? `${a.n}` : `${a.n}/${a.d}`);

const SAFE = 2n ** 53n;

/**
 * This function gives `x × 2^k` for a result of `2^-1022` or more. The double `2 ** k` is 0 for a `k` far below 0, so a
 * small `k` goes in two steps. The caller gives an `x` of `2^67` or more, so a large `k` gives an infinity.
 */
const scale2 = (x: number, k: number): number => (k < -1000 ? x * 2 ** -1000 * 2 ** (k + 1000) : x * 2 ** k);

/**
 * This function gives the nearest double to the value, with ties to even. The error is at most half a unit in the last
 * place. A value past the range of the doubles gives an infinity, and a value too small gives 0 or a subnormal. A value
 * below 0 that is too small gives `-0`, as a division of two doubles does.
 */
export const toNumber = (a: Rational): number => {
  const negative = checked(a).n < 0n;
  const n = negative ? -a.n : a.n;
  const d = a.d;
  // both fields are exact doubles, and one IEEE division rounds to the nearest double
  if (n <= SAFE && d <= SAFE) return Number(a.n) / Number(d);
  if (d === 1n) return Number(a.n);
  const bitsN = bitLength(n);
  const bitsD = bitLength(d);
  let value: number;
  // the value is more than 2^(bitsN - 1 - bitsD), so a small gap of bits skips the exact test
  if (bitsD - bitsN + 1 > 1022 && n << 1022n < d) {
    // the value is less than 2^-1022: round to a whole count of the subnormal step 2^-1074, ties to even
    const scaled = n << 1074n;
    let q = scaled / d;
    const twice = (scaled - q * d) << 1n;
    if (twice > d || (twice === d && (q & 1n) === 1n)) q += 1n;
    value = Number(q) * Number.MIN_VALUE;
  } else {
    // a quotient of at least 67 bits, and a sticky bit for the remainder, give one correct rounding in Number()
    const s = bitsD - bitsN + 67;
    const top = s >= 0 ? n << BigInt(s) : n;
    const bottom = s >= 0 ? d : d << BigInt(-s);
    const q = top / bottom;
    const sticky = q * bottom === top ? 0n : 1n;
    value = scale2(Number((q << 1n) | sticky), -(s + 1));
  }
  return negative ? -value : value;
};
