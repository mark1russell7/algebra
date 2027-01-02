// The greatest common divisor of two integers, the least common multiple, and the coefficients of Bézout.

/** The result of `extendedGcd(a, b)`: the divisor `gcd` and two coefficients with `a·x + b·y = gcd`. */
export interface Bezout {
  /** This value is the greatest common divisor of `a` and `b`. It is not negative. */
  readonly gcd: bigint;
  /** This value is the coefficient of `a`. */
  readonly x: bigint;
  /** This value is the coefficient of `b`. */
  readonly y: bigint;
}

/** This function refuses a value that is not a `bigint`. The remainder of two numbers is not equal to `0n`, so a search with numbers has no end. */
function requireIntegers(a: bigint, b: bigint): void {
  if (typeof a !== "bigint" || typeof b !== "bigint") throw new TypeError("a divisor needs two values of the type bigint");
}

/** This function gives the absolute value of an integer. */
export function abs(a: bigint): bigint {
  return a < 0n ? -a : a;
}

/**
 * This function gives the greatest common divisor of `a` and `b`. The divisor is not negative, and the divisor of 0 and 0
 * is 0.
 *
 * @throws TypeError when `a` or `b` is not a `bigint`.
 */
export function gcd(a: bigint, b: bigint): bigint {
  requireIntegers(a, b);
  let [r0, r1] = [abs(a), abs(b)];
  while (r1 !== 0n) [r0, r1] = [r1, r0 % r1];
  return r0;
}

/** This function gives the least common multiple of `a` and `b`. The multiple is not negative, and it is 0 when `a` or `b` is 0. */
export function lcm(a: bigint, b: bigint): bigint {
  if (a === 0n || b === 0n) return 0n;
  return abs((a / gcd(a, b)) * b);
}

/**
 * This function gives `gcd(a, b)` and two integers `x` and `y` with `a·x + b·y = gcd(a, b)`. The method is the
 * extended algorithm of Euclid. Each step keeps `a·s + b·t = r` for each remainder `r`, so the coefficients are exact.
 *
 * @throws TypeError when `a` or `b` is not a `bigint`.
 */
export function extendedGcd(a: bigint, b: bigint): Bezout {
  requireIntegers(a, b);
  let [r0, r1] = [a, b];
  let [s0, s1] = [1n, 0n];
  let [t0, t1] = [0n, 1n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  return r0 < 0n ? { gcd: -r0, x: -s0, y: -t0 } : { gcd: r0, x: s0, y: t0 };
}
