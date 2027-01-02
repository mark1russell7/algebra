/**
 * The decisions that a result proves: the truth value of a comparison, and the sign of an expression. Each evaluator has
 * one function for each of the two. A result that proves nothing gives `"undecided"`.
 *
 * A comparison document has the value 1 for true and 0 for false. So only a result that is the point 1 or the point 0
 * decides it. Each other result gives `"undecided"`, also an exact result of an expression document.
 *
 * A result of the verb `static` has the field `enclosure`. Use `decideInterval` and `signOfInterval` for it.
 *
 * @packageDocumentation
 */
import * as B from "@algebra/bigfloat";
import * as Q from "@mark1russell7/rational";
import type { Ball } from "@mark1russell7/interval";
import type { BigEnclosure } from "./bigfloat-evaluator.ts";
import type { ExactResult } from "./exact.ts";
import type { FloatResult } from "./float.ts";
import { NO_CLAIM } from "./interval-evaluator.ts";
import type { Enclosure } from "./interval-evaluator.ts";

/** A truth value of a comparison: `true`, `false`, or `"undecided"` when the evaluator cannot tell. */
export type Truth = boolean | "undecided";

/** A sign of an expression: `-1`, `0`, `1`, or `"undecided"` when the evaluator cannot tell. */
export type Sign = -1 | 0 | 1 | "undecided";

/** The one rule of a truth value, from the two tests of a point. */
const truthOf = (isOne: boolean, isZero: boolean): Truth => (isOne ? true : isZero ? false : "undecided");

/** The rule of a float with a bound of its error. The comparison of the two floats is exact. */
const boundedTruth = (value: number, error: number): Truth => truthOf(error === 0 && value === 1, error === 0 && value === 0);

/** The sign of a float with a bound of its error. The sum with 0 turns `-0` into `0`. */
const boundedSign = (value: number, error: number): Sign =>
  error === 0 || Math.abs(value) > error ? ((Math.sign(value) + 0) as -1 | 0 | 1) : "undecided";

/** The sign of an interval, from the signs of its two ends. */
const endsSign = (low: number, high: number): Sign => (low > 0 ? 1 : high < 0 ? -1 : low === 0 && high === 0 ? 0 : "undecided");

/**
 * This function gives the truth value of a result of `compileFloat` for a comparison document.
 *
 * @param result - The value and the bound of its error.
 * @returns `true` for the value 1 with the error 0, `false` for the value 0 with the error 0, else `"undecided"`.
 */
export const decideFloat = (result: FloatResult): Truth => boundedTruth(result.value, result.error);

/**
 * This function gives the truth value of a ball of a comparison document.
 *
 * @param ball - The result of a comparison document.
 * @returns `true` for the midpoint 1 with the radius 0, `false` for the midpoint 0 with the radius 0, else
 *   `"undecided"`.
 */
export const decideBall = (ball: Ball): Truth => boundedTruth(ball.mid, ball.rad);

/**
 * This function gives the truth value of the result of a comparison document.
 *
 * @param result - The result of a comparison document.
 * @returns `true` for `[1, 1]`, `false` for `[0, 0]`, and `"undecided"` for each other result.
 */
export function decideInterval(result: Enclosure): Truth {
  if (result === null || result === NO_CLAIM) return "undecided";
  return truthOf(result[0] === 1 && result[1] === 1, result[0] === 0 && result[1] === 0);
}

const BIG_ONE = B.fromNumber(1);

/**
 * This function gives the truth value of the result of a comparison document.
 *
 * @param result - The result of a comparison document.
 * @returns `true` for the point 1, `false` for the point 0, and `"undecided"` for each other result.
 */
export function decideBigfloat(result: BigEnclosure): Truth {
  if (result === null || result === NO_CLAIM) return "undecided";
  const { low, high } = result;
  return truthOf(B.equals(low, BIG_ONE) && B.equals(high, BIG_ONE), low.sign === 0 && high.sign === 0);
}

/**
 * This function gives the truth value of an exact result of a comparison document.
 *
 * @param result - The result of a comparison document.
 * @returns `true` for 1, `false` for 0, and `"undecided"` for each other result.
 */
export function decideExact(result: ExactResult): Truth {
  if (result === null || result === NO_CLAIM) return "undecided";
  return truthOf(Q.equals(result, Q.ONE), Q.equals(result, Q.ZERO));
}

/**
 * This function gives the sign that a result of `compileFloat` proves. The bound must be smaller than the size of the
 * value, or zero.
 *
 * @param result - The value and the bound of its error.
 * @returns The sign of the exact value, or `"undecided"`.
 */
export const signOfFloat = (result: FloatResult): Sign => boundedSign(result.value, result.error);

/**
 * This function gives the sign that a ball proves.
 *
 * @param ball - The midpoint and the radius.
 * @returns The sign of each value in the ball, or `"undecided"`.
 */
export const signOfBall = (ball: Ball): Sign => boundedSign(ball.mid, ball.rad);

/**
 * This function gives the sign that an interval proves.
 *
 * @param result - The interval, `null` or `"no claim"`.
 * @returns The sign of each value in the interval, or `"undecided"`.
 */
export function signOfInterval(result: Enclosure): Sign {
  return result === null || result === NO_CLAIM ? "undecided" : endsSign(result[0], result[1]);
}

/**
 * This function gives the sign that a `BigFloat` interval proves.
 *
 * @param result - The interval, `null` or `"no claim"`.
 * @returns The sign of each value in the interval, or `"undecided"`.
 */
export function signOfBigfloat(result: BigEnclosure): Sign {
  return result === null || result === NO_CLAIM ? "undecided" : endsSign(result.low.sign, result.high.sign);
}

/**
 * This function gives the sign of an exact result.
 *
 * @param result - The rational, `null` or `"no claim"`.
 * @returns The sign of the rational, or `"undecided"`.
 */
export function signOfExact(result: ExactResult): Sign {
  return result === null || result === NO_CLAIM ? "undecided" : Q.sign(result);
}
