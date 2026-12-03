// Dense polynomials in one variable k with integer coefficients, the lowest degree first. The product is `convolve` of
// the integer core. The module is internal to the entry: the general polynomials are in @algebra/polynomial (A8).
import { convolve } from "../convolve.ts";

/** A polynomial in k: the coefficients, the lowest degree first, with no zero at the end. The empty list is 0. */
export type IntegerPolynomial = readonly bigint[];

/** This function removes the zero coefficients at the end of a list. */
export function trim(p: readonly bigint[]): IntegerPolynomial {
  let end = p.length;
  while (end > 0 && p[end - 1] === 0n) end -= 1;
  return p.slice(0, end);
}

/** This function gives `p + q`. */
export function add(p: IntegerPolynomial, q: IntegerPolynomial): IntegerPolynomial {
  return trim(Array.from({ length: Math.max(p.length, q.length) }, (_, i) => (p[i] ?? 0n) + (q[i] ?? 0n)));
}

/** This function gives `c·p`. */
export function scale(p: IntegerPolynomial, c: bigint): IntegerPolynomial {
  return trim(p.map((a) => a * c));
}

/** This function gives `p − q`. */
export function subtract(p: IntegerPolynomial, q: IntegerPolynomial): IntegerPolynomial {
  return add(p, scale(q, -1n));
}

/** This function gives `p·q`, through `convolve` of the integer core. */
export function multiply(p: IntegerPolynomial, q: IntegerPolynomial): IntegerPolynomial {
  return trim(convolve(p, q));
}

/** This function gives `p / c` when `c` divides each coefficient, and `undefined` when it does not. */
export function divideExact(p: IntegerPolynomial, c: bigint): IntegerPolynomial | undefined {
  if (c === 0n || p.some((a) => a % c !== 0n)) return undefined;
  return p.map((a) => a / c);
}

/** This function gives the polynomial `p(k + s)`, by the rule of Horner with the factor `k + s`. */
export function shift(p: IntegerPolynomial, s: bigint): IntegerPolynomial {
  let result: IntegerPolynomial = [];
  for (let i = p.length - 1; i >= 0; i -= 1) result = add(multiply(result, [s, 1n]), [p[i] ?? 0n]);
  return result;
}

/** This function gives the value of `p` at `k`. */
export function evaluate(p: IntegerPolynomial, k: bigint): bigint {
  let value = 0n;
  for (let i = p.length - 1; i >= 0; i -= 1) value = value * k + (p[i] ?? 0n);
  return value;
}

/**
 * This function gives `true` when each coefficient is 0 or more and the constant term is more than 0. Then
 * `p(k) ≥ p(0) > 0` for each `k ≥ 0`, so the result is a proof of positivity, not a sample.
 */
export function positiveFromZero(p: IntegerPolynomial): boolean {
  return (p[0] ?? 0n) > 0n && p.every((a) => a >= 0n);
}

/** This function gives the sign of `p(k) − q(k)` for each large k: the sign of the leading coefficient of `p − q`. */
export function compareEventually(p: IntegerPolynomial, q: IntegerPolynomial): -1 | 0 | 1 {
  const difference = subtract(p, q);
  const leading = difference[difference.length - 1];
  return leading === undefined ? 0 : leading > 0n ? 1 : -1;
}
