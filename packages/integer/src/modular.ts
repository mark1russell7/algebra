// Arithmetic modulo a positive integer: the least residue, powers, inverses and the Chinese remainder theorem.
import { extendedGcd } from "./gcd.ts";

/** A congruence `n ≡ residue (mod modulus)`. */
export interface Congruence {
  /** This value is the residue. `crt` gives the least residue that is not negative. */
  readonly residue: bigint;
  /** This value is the modulus. It is a positive integer. */
  readonly modulus: bigint;
}

function checkModulus(modulus: bigint): void {
  if (modulus < 1n) throw new RangeError(`The modulus ${String(modulus)} is not a positive integer.`);
}

/** This function gives the least residue of `a` modulo `m`: the integer `r` with `0 ≤ r < m` and `a ≡ r (mod m)`. */
export function mod(a: bigint, m: bigint): bigint {
  checkModulus(m);
  const r = a % m;
  return r < 0n ? r + m : r;
}

/**
 * This function gives the inverse of `a` modulo `m`: the least residue `x` with `a·x ≡ 1 (mod m)`. It gives
 * `undefined` when `a` and `m` have a common divisor more than 1, because then `a` has no inverse.
 */
export function modInverse(a: bigint, m: bigint): bigint | undefined {
  checkModulus(m);
  const { gcd, x } = extendedGcd(mod(a, m), m);
  return gcd === 1n ? mod(x, m) : undefined;
}

/**
 * This function gives `base` to the power `exponent`, modulo `modulus`, as a least residue. The method squares and
 * multiplies, so the time grows with the count of bits of the exponent. A negative exponent uses the inverse of the
 * base, and the function throws a `RangeError` when the base has no inverse.
 */
export function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  checkModulus(modulus);
  if (exponent < 0n) {
    const inverse = modInverse(base, modulus);
    if (inverse === undefined) throw new RangeError(`The base ${String(base)} has no inverse modulo ${String(modulus)}.`);
    return modPow(inverse, -exponent, modulus);
  }
  let result = 1n % modulus;
  let square = mod(base, modulus);
  for (let e = exponent; e > 0n; e >>= 1n) {
    if ((e & 1n) === 1n) result = (result * square) % modulus;
    square = (square * square) % modulus;
  }
  return result;
}

/**
 * This function gives the solution of a list of congruences by the Chinese remainder theorem. The solution is one
 * congruence. Its modulus is the least common multiple of the moduli. Its residue is the least solution that is not
 * negative. The moduli can have common divisors. The function gives `undefined` when two congruences do not
 * agree, because then no integer is a solution. An empty list gives `0 (mod 1)`.
 */
export function crt(congruences: readonly Congruence[]): Congruence | undefined {
  let residue = 0n;
  let modulus = 1n;
  for (const next of congruences) {
    checkModulus(next.modulus);
    const { gcd, x } = extendedGcd(modulus, next.modulus);
    const difference = mod(next.residue, next.modulus) - residue;
    if (difference % gcd !== 0n) return undefined;
    const step = next.modulus / gcd;
    const t = mod((difference / gcd) * x, step);
    const combined = modulus * step;
    residue = mod(residue + modulus * t, combined);
    modulus = combined;
  }
  return { residue, modulus };
}
