// The exact convolution of two lists of integers: the product of two polynomials with integer coefficients.

/** The method of `convolve`. The method `auto` selects `schoolbook` or `kronecker` by the limit `CONVOLVE_LIMIT`. */
export type ConvolveMethod = "auto" | "schoolbook" | "kronecker";

/** The options of `convolve`. */
export interface ConvolveOptions {
  /** This option is the method. The default is `auto`. Each method gives the same result. */
  readonly method?: ConvolveMethod;
}

/**
 * This value is the shortest length of the shorter list for which the method `auto` selects `kronecker`. The bench of
 * the package `@algebra/integer-bench` sets it in CI: from this length up, `kronecker` takes less time at each
 * coefficient size of the bench. The worst length of the 5 jobs of the bench on 2026-12-04 is 64.
 */
export const CONVOLVE_LIMIT = 64;

/**
 * This function gives the convolution of `a` and `b`: the item `i` of the result is the sum of `a[j]·b[i − j]`. When
 * each list holds the coefficients of a polynomial, the lowest degree first, the result holds the coefficients of
 * the product. The result has `a.length + b.length − 1` items, or no item when a list is empty.
 *
 * Each method is exact on bigint. The method `schoolbook` adds each product of two items, so its time grows with
 * `a.length·b.length`. The method `kronecker` packs each list into one bigint, multiplies the two bigints, and unpacks
 * the product. The engine multiplies large bigints faster than the schoolbook method, so `kronecker` is faster for
 * long lists. The method `auto` selects `kronecker` when the shorter list has `CONVOLVE_LIMIT` items or more.
 *
 * @param a - The first list.
 * @param b - The second list.
 * @param options - The method.
 * @returns The convolution.
 */
export function convolve(a: readonly bigint[], b: readonly bigint[], options: ConvolveOptions = {}): bigint[] {
  const method = options.method ?? "auto";
  if (method !== "auto" && method !== "schoolbook" && method !== "kronecker") {
    throw new RangeError(`The method of convolve is auto, schoolbook or kronecker, not ${String(method)}.`);
  }
  if (a.length === 0 || b.length === 0) return [];
  if (method === "kronecker") return kronecker(a, b);
  if (method === "schoolbook") return schoolbook(a, b);
  return Math.min(a.length, b.length) < CONVOLVE_LIMIT ? schoolbook(a, b) : kronecker(a, b);
}

/** This function gives the convolution of two lists that are not empty, by the sum of each product of two items. */
function schoolbook(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  const result = new Array<bigint>(a.length + b.length - 1).fill(0n);
  for (const [i, left] of a.entries()) {
    if (left === 0n) continue;
    for (const [j, right] of b.entries()) result[i + j] = (result[i + j] ?? 0n) + left * right;
  }
  return result;
}

/** This function gives the largest absolute value of the items of a list. */
function largest(list: readonly bigint[]): bigint {
  let most = 0n;
  for (const value of list) {
    const size = value < 0n ? -value : value;
    if (size > most) most = size;
  }
  return most;
}

/** This function gives the count of bits of a value that is not negative. The count for 0 is 0. */
const bitLength = (value: bigint): number => (value === 0n ? 0 : value.toString(2).length);

/**
 * This function gives the convolution of two lists that are not empty, by Kronecker substitution. Each list becomes
 * the value of its polynomial at `2^k`. The product of the two values holds each coefficient of the result in one
 * slot of `k` bits.
 *
 * - A coefficient of the result is a sum of at most `n = min(a.length, b.length)` products. Thus its absolute value is
 *   less than `2^(bits(n) + bits(max |a|) + bits(max |b|))`. The slot has one more bit for the sign, so each
 *   coefficient is in `(−2^(k−1), 2^(k−1))`.
 * - The slots hold balanced digits. A slot value of `2^(k−1)` or more is a negative coefficient, with a carry of 1
 *   into the next slot. So the unpack is exact for each sign.
 * - The pack and the unpack use hexadecimal text, so their time is linear in the count of bits.
 */
function kronecker(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  const count = a.length + b.length - 1;
  const most = [largest(a), largest(b)] as const;
  if (most[0] === 0n || most[1] === 0n) return new Array<bigint>(count).fill(0n);
  const terms = BigInt(Math.min(a.length, b.length));
  const bits = bitLength(terms) + bitLength(most[0]) + bitLength(most[1]) + 1;
  const digits = Math.ceil(bits / 4);
  return unpack(pack(a, digits) * pack(b, digits), count, digits);
}

/** This function gives the sum of `list[i]·16^(digits·i)`: the value of the polynomial of the list at `16^digits`. */
function pack(list: readonly bigint[], digits: number): bigint {
  const zero = "0".repeat(digits);
  const positive: string[] = [];
  const negative: string[] = [];
  let signs = false;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const value = list[i] ?? 0n;
    if (value < 0n) {
      signs = true;
      positive.push(zero);
      negative.push((-value).toString(16).padStart(digits, "0"));
    } else {
      positive.push(value === 0n ? zero : value.toString(16).padStart(digits, "0"));
      negative.push(zero);
    }
  }
  const value = BigInt(`0x${positive.join("")}`);
  return signs ? value - BigInt(`0x${negative.join("")}`) : value;
}

/** This function gives the `count` balanced digits of base `16^digits` of a value, the lowest digit first. */
function unpack(value: bigint, count: number, digits: number): bigint[] {
  const negative = value < 0n;
  const text = (negative ? -value : value).toString(16).padStart(count * digits, "0");
  if (text.length > count * digits) throw new RangeError("The product of convolve is past its slots.");
  const full = 1n << BigInt(4 * digits);
  const half = full >> 1n;
  const result = new Array<bigint>(count);
  let carry = 0n;
  for (let i = 0; i < count; i += 1) {
    const end = text.length - i * digits;
    let digit = BigInt(`0x${text.slice(end - digits, end)}`) + carry;
    carry = digit >= half ? 1n : 0n;
    if (carry === 1n) digit -= full;
    result[i] = negative ? -digit : digit;
  }
  if (carry !== 0n) throw new RangeError("The product of convolve is past its slots.");
  return result;
}
