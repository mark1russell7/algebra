// The prime factors of a positive integer by trial division. The package does not export this module yet: the entry
// /unit-fractions uses it. The primes of the integer home (BPSW tests and certificates) come in a later item.

/** A prime and its power in a factorization. */
export interface PrimePower {
  /** This value is the prime. */
  readonly prime: bigint;
  /** This value is the power of the prime. It is 1 or more. */
  readonly power: number;
}

/** The largest integer that a JavaScript number holds exactly. */
const SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function factorSafe(n: number): PrimePower[] {
  const factors: PrimePower[] = [];
  let rest = n;
  const take = (p: number): void => {
    let power = 0;
    while (rest % p === 0) {
      rest /= p;
      power += 1;
    }
    if (power > 0) factors.push({ prime: BigInt(p), power });
  };
  take(2);
  take(3);
  for (let p = 5; p * p <= rest; p += 6) {
    take(p);
    take(p + 2);
  }
  if (rest > 1) factors.push({ prime: BigInt(rest), power: 1 });
  return factors;
}

function factorLarge(n: bigint): PrimePower[] {
  const factors: PrimePower[] = [];
  let rest = n;
  const take = (p: bigint): void => {
    let power = 0;
    while (rest % p === 0n) {
      rest /= p;
      power += 1;
    }
    if (power > 0) factors.push({ prime: p, power });
  };
  take(2n);
  take(3n);
  for (let p = 5n; p * p <= rest; p += 6n) {
    take(p);
    take(p + 2n);
  }
  if (rest > 1n) factors.push({ prime: rest, power: 1 });
  return factors;
}

/**
 * This function gives the prime factors of a positive integer, the least prime first. The method is trial division
 * by 2, 3 and each integer `6j ± 1`. Its time grows with the square root of the second largest prime factor. An
 * integer up to `Number.MAX_SAFE_INTEGER` uses exact number arithmetic, which is faster than bigint.
 */
export function trialFactor(n: bigint): PrimePower[] {
  if (n < 1n) throw new RangeError(`The integer ${String(n)} is not positive.`);
  return n <= SAFE ? factorSafe(Number(n)) : factorLarge(n);
}
