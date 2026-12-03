// The equation K/n = 1/x + 1/y + 1/z: the statement of a problem, the exact check of a triple, and an exhaustive search.
import { gcd } from "../gcd.ts";
import { trialFactor } from "../factor.ts";

/** The statement "for each n ≥ least, K/n = 1/x + 1/y + 1/z has a solution in positive integers". */
export interface UnitFractionProblem {
  /** This value is the numerator K. It is a positive integer. */
  readonly numerator: bigint;
  /** This value is the least n of the statement. */
  readonly least: bigint;
  /** This value is `true` when the statement asks for `x < y < z`, and `false` when it asks for `x ≤ y ≤ z`. */
  readonly distinct: boolean;
}

/** A solution `[x, y, z]` with `x ≤ y ≤ z`. */
export type Triple = readonly [bigint, bigint, bigint];

/** The statement `erdos_242` of the conjecture of Erdős and Straus: 4/n with `1 ≤ x < y < z`, for each `n > 2`. */
export const ERDOS_STRAUS: UnitFractionProblem = { numerator: 4n, least: 3n, distinct: true };

/** The conjecture of Sierpiński: 5/n with positive integers `x`, `y` and `z`, for each `n ≥ 2`. */
export const SIERPINSKI: UnitFractionProblem = { numerator: 5n, least: 2n, distinct: false };

/**
 * This function gives `true` when the triple is a solution for `n`. The check is exact: `1 ≤ x ≤ y ≤ z`, with `x < y < z`
 * when the problem asks for distinct values, and `K·x·y·z = n·(x·y + y·z + z·x)`.
 */
export function checkTriple(problem: UnitFractionProblem, n: bigint, triple: Triple): boolean {
  const [x, y, z] = triple;
  if (n < 1n || x < 1n || x > y || y > z) return false;
  if (problem.distinct && (x === y || y === z)) return false;
  return problem.numerator * x * y * z === n * (x * y + y * z + z * x);
}

/** This function gives each divisor of `q²` that is not more than `q`, the least first. */
function divisorsOfSquareUpTo(q: bigint, factors: ReadonlyMap<bigint, number>): bigint[] {
  let divisors = [1n];
  for (const [prime, power] of factors) {
    const next: bigint[] = [];
    for (const d of divisors) {
      let value = d;
      for (let e = 0; e <= 2 * power && value <= q; e += 1) {
        next.push(value);
        value *= prime;
      }
    }
    divisors = next;
  }
  return divisors.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** This function adds the prime factors of `value` to a map of powers. */
function addFactors(into: Map<bigint, number>, value: bigint, sign: 1 | -1): void {
  for (const { prime, power } of trialFactor(value)) into.set(prime, (into.get(prime) ?? 0) + sign * power);
}

/**
 * This function finds a solution for `n` by an exhaustive search. It gives the solution with the least `x`, and then
 * the least `y`, or `undefined` when no solution exists.
 *
 * - The least term is `1/x`, so `n/K < x ≤ 3n/K`, and `x < 3n/K` for distinct values.
 * - For each `x`, the rest is `p/q = K/n − 1/x` in lowest terms. Then `1/y + 1/z = p/q` when
 *   `(p·y − q)·(p·z − q) = q²`. So each divisor `u ≤ q` of `q²` with `p | q + u` gives `y = (q + u)/p`
 *   and `z = (q + q²/u)/p`.
 * - The factors of `q²` come from the trial division of `n` and `x`.
 */
export function findTriple(problem: UnitFractionProblem, n: bigint): Triple | undefined {
  const k = problem.numerator;
  if (n < 1n || k < 1n) return undefined;
  const nFactors = new Map<bigint, number>();
  addFactors(nFactors, n, 1);
  const high = problem.distinct ? (3n * n + k - 1n) / k - 1n : (3n * n) / k;
  for (let x = n / k + 1n; x <= high; x += 1n) {
    const top = k * x - n;
    const bottom = n * x;
    const common = gcd(top, bottom);
    const p = top / common;
    const q = bottom / common;
    const factors = new Map(nFactors);
    addFactors(factors, x, 1);
    if (common > 1n) addFactors(factors, common, -1);
    for (const [prime, power] of factors) if (power === 0) factors.delete(prime);
    for (const u of divisorsOfSquareUpTo(q, factors)) {
      if ((q + u) % p !== 0n) continue;
      const y = (q + u) / p;
      const z = (q + (q * q) / u) / p;
      if (y < x || (problem.distinct && (y === x || y === z))) continue;
      return [x, y, z];
    }
  }
  return undefined;
}
