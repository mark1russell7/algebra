/**
 * The exact value and the condition number of a polynomial document at a point, with `@mark1russell7/rational`.
 *
 * The condition number is the absolute evaluation over the absolute exact value. The absolute evaluation replaces each
 * literal and each variable by its absolute value, and each `sub` by an `add`. It is the factor of the forward bound of
 * a polynomial (Higham, chapter 3). A condition of 1 tells that the evaluation has no cancellation.
 *
 * @packageDocumentation
 */
import { childrenOf, fold } from "@mark1russell7/expression";
import type { Expression, Several } from "@mark1russell7/expression";
import * as Q from "@mark1russell7/rational";
import type { Rational } from "@mark1russell7/rational";

const POLYNOMIAL_KINDS: ReadonlySet<Expression["type"]> = new Set(["num", "var", "add", "sub", "mul", "neg", "pow"]);

/** The exact value of a document at a point, and the exact value of its absolute evaluation. */
export interface ExactValue {
  readonly value: Rational;
  readonly absolute: Rational;
}

/**
 * This function tells if a document is a polynomial in the sense of this module. Its kinds are `num`, `var`, `add`,
 * `sub`, `mul`, `neg`, and `pow` with an exponent of 0 or more.
 *
 * @param doc - The document.
 * @returns `true` for a polynomial document.
 */
export function isPolynomial(doc: Expression): boolean {
  if (!POLYNOMIAL_KINDS.has(doc.type) || (doc.type === "pow" && doc.value.exp < 0)) return false;
  return childrenOf(doc).every(isPolynomial);
}

/**
 * This function gives the exact value and the exact absolute evaluation of a polynomial document at a point.
 *
 * @param doc - The document.
 * @param variables - The names of the variables, in the order of `point`.
 * @param point - The finite value of each variable.
 * @returns The two exact values, or `undefined` when the document is not a polynomial.
 */
export function exactValue(doc: Expression, variables: readonly string[], point: readonly number[]): ExactValue | undefined {
  if (!isPolynomial(doc)) return undefined;
  const values = new Map(variables.map((name, i) => [name, Q.fromFloat(point[i] as number)]));
  const leaf = (value: Rational): ExactValue => ({ value, absolute: Q.abs(value) });
  const each = (op: (a: Rational, b: Rational) => Rational) => (parts: Several<ExactValue>): ExactValue =>
    parts.reduce((x, y) => ({ value: op(x.value, y.value), absolute: op(x.absolute, y.absolute) }));
  return fold<ExactValue>(doc, {
    num: (value) => leaf(Q.fromFloat(value)),
    var(name) {
      const v = values.get(name);
      if (v === undefined) throw new RangeError(`The variable ${name} has no value.`);
      return leaf(v);
    },
    neg: (p) => ({ value: Q.neg(p.value), absolute: p.absolute }),
    pow: (p, exp) => ({ value: Q.pow(p.value, exp), absolute: Q.pow(p.absolute, exp) }),
    sub: (a, b) => ({ value: Q.sub(a.value, b.value), absolute: Q.add(a.absolute, b.absolute) }),
    add: each(Q.add),
    mul: each(Q.mul),
    other(e) {
      throw new RangeError(`The kind ${e.type} is not a polynomial kind.`);
    },
  });
}

/**
 * This function gives the condition number of a polynomial document at a point. A zero value with a zero absolute
 * evaluation gives 1. A zero value with another absolute evaluation gives `Infinity`.
 *
 * @param doc - The document.
 * @param variables - The names of the variables, in the order of `point`.
 * @param point - The finite value of each variable.
 * @returns The condition number, rounded to a float, or `undefined` when the document is not a polynomial.
 */
export function condition(doc: Expression, variables: readonly string[], point: readonly number[]): number | undefined {
  const exact = exactValue(doc, variables, point);
  if (exact === undefined) return undefined;
  if (Q.sign(exact.value) === 0) return Q.sign(exact.absolute) === 0 ? 1 : Infinity;
  return Q.toNumber(Q.div(exact.absolute, Q.abs(exact.value)));
}
