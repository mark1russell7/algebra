// The search for a family of solutions for each class of n modulo M. A family is three polynomials in k with integer
// coefficients, for n = M·k + r. `checkCover` of check.ts examines each family and does not trust this search.
import { gcd } from "../gcd.ts";
import { mod, modInverse } from "../modular.ts";
import * as P from "./polynomial.ts";
import type { IntegerPolynomial } from "./polynomial.ts";
import { findTriple, type Triple, type UnitFractionProblem } from "./triple.ts";

/** The family of the class `n ≡ residue (mod M)`. */
export interface ClassFamily {
  /** This value is the residue r, with `0 ≤ r < M`. */
  readonly residue: bigint;
  /** This text tells how the search made the family, for a person. The check does not read it. */
  readonly rule: string;
  /**
   * These values are the polynomials of x, y and z in k, for `n = M·k + r`, in the order of their values for large k.
   * For distinct values, the check also proves `x < y < z` at each k from the shift. For positive values, the order
   * is not necessary: a solution in a different order is also a solution.
   */
  readonly x: IntegerPolynomial;
  readonly y: IntegerPolynomial;
  readonly z: IntegerPolynomial;
  /** This value is the shift k0: each polynomial p meets `positiveFromZero(p(k + k0))`. */
  readonly shift: bigint;
  /** These values are the triples for each k from the least k of the problem to `shift − 1`, in order. */
  readonly small: readonly Triple[];
}

/** The families of each class modulo M that the search covers, and the classes that stay open. */
export interface ClassCover {
  readonly problem: UnitFractionProblem;
  /** This value is the modulus M. */
  readonly modulus: bigint;
  /** This value is the largest parameter a, b or c of the families of the types I and II. */
  readonly limit: number;
  /** These values are the families, one for each covered class, the least residue first. */
  readonly families: readonly ClassFamily[];
  /** These values are the residues of the open classes, the least first. */
  readonly open: readonly bigint[];
}

/** The options of `classCover`. */
export interface CoverOptions {
  /** This value is the largest parameter a, b or c of the families of the types I and II. The default is 60. */
  readonly limit?: number | undefined;
  /** This value is `false` to use only the families of the types I and II, as a base for a comparison. The default is `true`. */
  readonly scaled?: boolean | undefined;
}

/** The default of the largest parameter a, b or c. */
export const DEFAULT_LIMIT: number = 60;

/** A family for each residue `r ≡ start (mod step)`. `build` gives the polynomials for `n = [r, M]`. */
interface Progression {
  readonly start: bigint;
  readonly step: bigint;
  readonly rule: string;
  readonly build: (n: IntegerPolynomial) => readonly IntegerPolynomial[] | undefined;
}

/** This function gives the exact quotient `p / c` of each coefficient, or `undefined`. */
const over = (p: IntegerPolynomial, c: bigint): IntegerPolynomial | undefined => P.divideExact(p, c);

/** This function gives the least two-term solution `K/q = 1/u + 1/v` with `u ≤ v`, or `undefined`. */
function leastPair(k: bigint, q: bigint): readonly [bigint, bigint] | undefined {
  for (let u = (q + k - 1n) / k; u * k <= 2n * q; u += 1n) {
    const top = u * q;
    const bottom = k * u - q;
    if (bottom > 0n && top % bottom === 0n && top / bottom >= u) return [u, top / bottom];
  }
  return undefined;
}

/** This function gives each divisor of a positive integer, the least first. */
function divisorsOf(m: bigint): bigint[] {
  const low: bigint[] = [];
  const high: bigint[] = [];
  for (let d = 1n; d * d <= m; d += 1n) {
    if (m % d !== 0n) continue;
    low.push(d);
    if (d * d !== m) high.unshift(m / d);
  }
  return [...low, ...high];
}

/**
 * This function gives the families of each divisor q of M, for the classes with q | r. Then `n = q·m`, and a solution
 * of K/q gives a solution of K/n. With no triple for K/q, a pair `K/q = 1/u + 1/v` and the split
 * `1/t = 1/(t + 1) + 1/(t·(t + 1))` give one.
 */
function* scaledFamilies(problem: UnitFractionProblem, modulus: bigint): Generator<Progression> {
  const k = problem.numerator;
  for (const q of divisorsOf(modulus)) {
    if (q === 1n) continue;
    const triple = findTriple({ ...problem, least: 1n }, q);
    if (triple !== undefined) {
      const [a, b, c] = triple;
      yield { start: 0n, step: q, rule: `scaled: K/${String(q)} = 1/${String(a)} + 1/${String(b)} + 1/${String(c)}`, build: (n) => {
        const m = over(n, q);
        return m === undefined ? undefined : [P.scale(m, a), P.scale(m, b), P.scale(m, c)];
      } };
      continue;
    }
    const pair = leastPair(k, q);
    if (pair === undefined) continue;
    const [u, v] = pair;
    yield { start: 0n, step: q, rule: `split: K/${String(q)} = 1/${String(u)} + 1/${String(v)}, and 1/t = 1/(t + 1) + 1/(t(t + 1))`, build: (n) => {
      const m = over(n, q);
      if (m === undefined) return undefined;
      const t = P.scale(m, v);
      const next = P.add(t, [1n]);
      return [P.scale(m, u), next, P.multiply(t, next)];
    } };
  }
}

/**
 * This function gives the families of the types of Mordell, for each a ≤ b and c up to the limit (a < b for distinct
 * values). Type II: `x = a·b·d`, `y = a·c·d·n`, `z = b·c·d·n` with `c·n + a + b = K·a·b·c·d`. Type I: `x = a·b·d·n`,
 * `y = a·c·d`, `z = b·c·d` with `(a + b)·n + c = K·a·b·c·d`. Each gives one class modulo its step, and the step
 * must divide M.
 */
function* mordellFamilies(problem: UnitFractionProblem, modulus: bigint, limit: number): Generator<Progression> {
  const k = problem.numerator;
  const top = BigInt(limit);
  for (let a = 1n; a <= top; a += 1n) {
    for (let b = problem.distinct ? a + 1n : a; b <= top; b += 1n) {
      for (let c = 1n; c <= top; c += 1n) {
        const name = `a = ${String(a)}, b = ${String(b)}, c = ${String(c)}`;
        if ((a + b) % c === 0n && modulus % (k * a * b) === 0n) {
          const s = (a + b) / c;
          yield { start: mod(-s, k * a * b), step: k * a * b, rule: `type II: ${name}`, build: (n) => {
            const d = over(P.add(n, [s]), k * a * b);
            return d === undefined ? undefined : [P.scale(d, a * b), P.scale(P.multiply(d, n), a * c), P.scale(P.multiply(d, n), b * c)];
          } };
        }
        const whole = k * a * b * c;
        const g = gcd(a + b, whole);
        if (c % g !== 0n || modulus % (whole / g) !== 0n) continue;
        const step = whole / g;
        const inverse = modInverse((a + b) / g, step);
        if (inverse === undefined) continue;
        yield { start: mod((-c / g) * inverse, step), step, rule: `type I: ${name}`, build: (n) => {
          const d = over(P.add(P.scale(n, a + b), [c]), whole);
          return d === undefined ? undefined : [P.scale(P.multiply(d, n), a * b), P.scale(d, a * c), P.scale(d, b * c)];
        } };
      }
    }
  }
}

/** This function gives the least k with `M·k + r ≥ least`. */
export function leastK(problem: UnitFractionProblem, modulus: bigint, residue: bigint): bigint {
  const gap = problem.least - residue;
  return gap <= 0n ? 0n : (gap + modulus - 1n) / modulus;
}

/** This function gives the polynomials that must be positive after the shift: x, y and z, and y − x and z − y for distinct values. */
export function mustBePositive(problem: UnitFractionProblem, x: IntegerPolynomial, y: IntegerPolynomial, z: IntegerPolynomial): IntegerPolynomial[] {
  return problem.distinct ? [x, y, z, P.subtract(y, x), P.subtract(z, y)] : [x, y, z];
}

/** The most shifts that the search tries for one family. */
const SHIFT_LIMIT = 1000n;

/** This function makes the family of one residue, or gives `undefined` when the progression does not fit the class. */
function familyOf(problem: UnitFractionProblem, modulus: bigint, residue: bigint, progression: Progression): ClassFamily | undefined {
  const polynomials = progression.build([residue, modulus]);
  if (polynomials === undefined || polynomials.length !== 3) return undefined;
  const [x, y, z] = [...polynomials].sort(P.compareEventually) as [IntegerPolynomial, IntegerPolynomial, IntegerPolynomial];
  if (problem.distinct && (P.compareEventually(x, y) === 0 || P.compareEventually(y, z) === 0)) return undefined;
  const first = leastK(problem, modulus, residue);
  const positive = mustBePositive(problem, x, y, z);
  let shift = first;
  while (!positive.every((p) => P.positiveFromZero(P.shift(p, shift)))) {
    shift += 1n;
    if (shift - first > SHIFT_LIMIT) return undefined;
  }
  const small: Triple[] = [];
  for (let k = first; k < shift; k += 1n) {
    const triple = findTriple(problem, residue + modulus * k);
    if (triple === undefined) return undefined;
    small.push(triple);
  }
  return { residue, rule: progression.rule, x, y, z, shift, small };
}

/**
 * This function finds a family for each class of n modulo M that its families cover, and gives the open classes. The
 * order of the families is fixed. First come the scaled families, one for each divisor of the modulus. Then come the
 * types II and I of Mordell, for each a, b and c. Each class gets the first family that fits it. So the result is the
 * same at each run.
 */
export function classCover(problem: UnitFractionProblem, modulus: bigint, options: CoverOptions = {}): ClassCover {
  if (modulus < 1n) throw new RangeError(`The modulus ${String(modulus)} is not positive.`);
  const limit = options.limit ?? DEFAULT_LIMIT;
  const size = Number(modulus);
  const families = new Array<ClassFamily | undefined>(size).fill(undefined);
  let left = size;
  const progressions = options.scaled === false ? [mordellFamilies(problem, modulus, limit)] : [scaledFamilies(problem, modulus), mordellFamilies(problem, modulus, limit)];
  for (const source of progressions) {
    for (const progression of source) {
      if (left === 0) break;
      for (let r = progression.start; r < modulus; r += progression.step) {
        if (families[Number(r)] !== undefined) continue;
        const family = familyOf(problem, modulus, r, progression);
        if (family === undefined) continue;
        families[Number(r)] = family;
        left -= 1;
      }
    }
  }
  const covered = families.filter((family): family is ClassFamily => family !== undefined);
  const open = families.flatMap((family, r) => (family === undefined ? [BigInt(r)] : []));
  return { problem, modulus, limit, families: covered, open };
}
