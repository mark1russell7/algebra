// The check of a class cover. It does not trust the search of cover.ts: it examines each identity in Z[k], each
// positivity after the shift, each small triple and the count of the classes.
import { leastK, mustBePositive, type ClassCover, type ClassFamily } from "./cover.ts";
import * as P from "./polynomial.ts";
import { checkTriple } from "./triple.ts";

/** The result of a check. */
export interface CheckResult {
  /** This value is `true` when the check finds no failure. */
  readonly ok: boolean;
  /** These texts tell each failure, for a person. */
  readonly failures: readonly string[];
}

/** This function gives the failures of one family. */
function familyFailures(cover: ClassCover, family: ClassFamily): string[] {
  const { problem, modulus } = cover;
  const where = `the class ${String(family.residue)} mod ${String(modulus)}`;
  const failures: string[] = [];
  const n: P.IntegerPolynomial = P.trim([family.residue, modulus]);
  const { x, y, z } = family;
  const left = P.scale(P.multiply(P.multiply(x, y), z), problem.numerator);
  const right = P.multiply(n, P.add(P.add(P.multiply(x, y), P.multiply(y, z)), P.multiply(z, x)));
  if (P.subtract(left, right).length !== 0) failures.push(`${where}: K·x·y·z and n·(x·y + y·z + z·x) are not the same polynomial.`);
  const first = leastK(problem, modulus, family.residue);
  if (family.shift < first) failures.push(`${where}: the shift ${String(family.shift)} is less than the least k ${String(first)}.`);
  for (const p of mustBePositive(problem, x, y, z)) {
    if (!P.positiveFromZero(P.shift(p, family.shift))) failures.push(`${where}: a polynomial is not positive from the shift ${String(family.shift)}.`);
  }
  const count = family.shift - first;
  if (BigInt(family.small.length) !== (count < 0n ? 0n : count)) failures.push(`${where}: ${String(family.small.length)} small triples, not ${String(count)}.`);
  for (const [i, triple] of family.small.entries()) {
    const value = family.residue + modulus * (first + BigInt(i));
    if (!checkTriple(problem, value, triple)) failures.push(`${where}: the small triple of n = ${String(value)} is not a solution.`);
  }
  return failures;
}

/**
 * This function examines a class cover. It passes when each residue modulo M is open or has one family, and each
 * family meets these conditions:
 *
 * - `K·x·y·z = n·(x·y + y·z + z·x)` in Z[k], with `n = M·k + r`. The check compares the coefficients exactly.
 * - Each polynomial p of x, y and z has each coefficient of `p(k + k0)` 0 or more, and a positive constant term. For
 *   distinct values, y − x and z − y also pass this check. So each k ≥ k0 gives positive integers in the order of the
 *   problem.
 * - Each k from the least k of the problem to `k0 − 1` has a small triple that `checkTriple` accepts.
 *
 * Then each n ≥ least in a class that is not open has a solution.
 */
export function checkCover(cover: ClassCover): CheckResult {
  const failures: string[] = [];
  const seen = new Map<bigint, string>();
  const mark = (residue: bigint, what: string): void => {
    if (residue < 0n || residue >= cover.modulus) failures.push(`The residue ${String(residue)} of ${what} is not from 0 to ${String(cover.modulus - 1n)}.`);
    else if (seen.has(residue)) failures.push(`The residue ${String(residue)} is ${String(seen.get(residue))} and ${what}.`);
    else seen.set(residue, what);
  };
  for (const residue of cover.open) mark(residue, "open");
  for (const family of cover.families) {
    mark(family.residue, "a family");
    failures.push(...familyFailures(cover, family));
  }
  if (BigInt(seen.size) !== cover.modulus) failures.push(`${String(seen.size)} residues have a family or are open, not ${String(cover.modulus)}.`);
  return { ok: failures.length === 0, failures };
}
