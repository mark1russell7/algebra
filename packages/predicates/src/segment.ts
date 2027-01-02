/**
 * The intersection of two closed segments `ab` and `cd`. The answer comes from four exact orientation signs and, for
 * collinear segments, from comparisons of the floats. A touch and a collinear overlap are explicit answers.
 *
 * @packageDocumentation
 */
import { orientCode } from "./orient.ts";
import { codeSign, requireFinite } from "./sign.ts";
import type { SignCode, Stage } from "./sign.ts";

/**
 * The relation of two closed segments.
 *
 * - `disjoint`: the segments have no common point.
 * - `cross`: the segments have one common point, and it is inside each segment. No end is on the other segment.
 * - `touch`: the segments have exactly one common point, and it is an end of one segment or of the two segments.
 * - `overlap`: the segments are on one line and they have a common part that is longer than 0.
 */
export type SegmentRelation = "disjoint" | "cross" | "touch" | "overlap";

/** The result of `classifySegments`. */
export interface SegmentIntersection {
  /** The relation of the two segments: `disjoint`, `cross`, `touch` or `overlap`. */
  readonly relation: SegmentRelation;
  /**
   * The value is `true` when the four points are on one line. Then the comparisons of the floats give the relation. A
   * segment of length 0 is on each line through its point.
   */
  readonly collinear: boolean;
  /** The value is `exact` when the exact stage decided one of the orientation signs that the answer used. */
  readonly stage: Stage;
}

const RELATIONS: readonly SegmentRelation[] = ["disjoint", "cross", "touch", "overlap"];
/** The codes of the relations, inside this package. */
export const DISJOINT = 0;
const CROSS = 1;
export const TOUCH = 2;
export const OVERLAP = 3;
/** The answer of `relationOfCodes` when the four points are on one line. The order of the ends then gives the relation. */
export const ON_ONE_LINE = -1;
/** The frozen results, at the index `4 relation + 2 collinear + exact`. The function makes no object for a result. */
const RESULTS: readonly SegmentIntersection[] = RELATIONS.flatMap((relation) =>
  [false, true].flatMap((collinear) => (["filter", "exact"] as const).map((stage) => Object.freeze({ relation, collinear, stage }))),
);

/** This function gives the frozen result of a relation code. */
export function result(relation: number, collinear: boolean, exact: boolean): SegmentIntersection {
  return RESULTS[relation * 4 + (collinear ? 2 : 0) + (exact ? 1 : 0)] as SegmentIntersection;
}

/**
 * This function refuses an input of two segments and a move that is not finite. The orientations get `d` in the place of
 * `c`, so an error from them names the wrong input.
 */
export function requireFiniteSegments(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, tx: number, ty: number): void {
  // A finite float times 0 is 0. An infinite float or NaN times 0 is NaN.
  if (ax * 0 + ay * 0 + bx * 0 + by * 0 + cx * 0 + cy * 0 + dx * 0 + dy * 0 + tx * 0 + ty * 0 === 0) return;
  requireFinite("ax ay bx by cx cy dx dy tx ty", [ax, ay, bx, by, cx, cy, dx, dy, tx, ty]);
}

/** This function gives `true` when the two points of the codes are on the same side of a line, and not on it. */
export function sameSide(k1: SignCode, k2: SignCode): boolean {
  return codeSign(k1) * codeSign(k2) > 0;
}

/**
 * This function is the one copy of the segment rule. The codes `k1` and `k2` are of `c` and `d` against the line `ab`,
 * and the caller examined them with `sameSide`. The codes `k3` and `k4` are of `a` and `b` against the line `cd`.
 *
 * @returns The code of the relation, or `ON_ONE_LINE`.
 */
export function relationOfCodes(k1: SignCode, k2: SignCode, k3: SignCode, k4: SignCode): number {
  if (sameSide(k3, k4)) return DISJOINT;
  const zeros = (codeSign(k1) === 0 ? 1 : 0) + (codeSign(k2) === 0 ? 1 : 0) + (codeSign(k3) === 0 ? 1 : 0) + (codeSign(k4) === 0 ? 1 : 0);
  // Here each segment meets the line of the other one. A zero sign puts an end on the other segment.
  return zeros === 4 ? ON_ONE_LINE : zeros > 0 ? TOUCH : CROSS;
}

/** The comparison of two points in the order of `x`, then of `y`. On one line, this order is an order along the line. */
function compare(px: number, py: number, qx: number, qy: number): number {
  return px < qx ? -1 : px > qx ? 1 : py < qy ? -1 : py > qy ? 1 : 0;
}

/** This function gives the relation of two collinear segments from the order of their ends along the line. */
function collinearRelation(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number {
  const abSwap = compare(ax, ay, bx, by) > 0;
  const cdSwap = compare(cx, cy, dx, dy) > 0;
  const [lo1x, lo1y, hi1x, hi1y] = abSwap ? [bx, by, ax, ay] : [ax, ay, bx, by];
  const [lo2x, lo2y, hi2x, hi2y] = cdSwap ? [dx, dy, cx, cy] : [cx, cy, dx, dy];
  // The common part goes from the larger low end to the smaller high end.
  const [lox, loy] = compare(lo1x, lo1y, lo2x, lo2y) >= 0 ? [lo1x, lo1y] : [lo2x, lo2y];
  const [hix, hiy] = compare(hi1x, hi1y, hi2x, hi2y) <= 0 ? [hi1x, hi1y] : [hi2x, hi2y];
  const order = compare(lox, loy, hix, hiy);
  return order < 0 ? OVERLAP : order === 0 ? TOUCH : DISJOINT;
}

/**
 * This function gives the exact relation of the closed segments `ab` and `cd`. The inputs must be finite.
 *
 * The rule uses the exact signs `orient(a, b, c)`, `orient(a, b, d)`, `orient(c, d, a)` and `orient(c, d, b)`. When
 * the first two signs are equal and not 0, the function stops after them.
 *
 * @param ax - The x of `a`. The next value `ay` is its y.
 * @param bx - The x of `b`. The next value `by` is its y.
 * @param cx - The x of `c`. The next value `cy` is its y.
 * @param dx - The x of `d`. The next value `dy` is its y.
 * @returns The relation, the collinear flag and the stage.
 * @throws RangeError - The function refuses an input that is not finite.
 */
export function classifySegments(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): SegmentIntersection {
  requireFiniteSegments(ax, ay, bx, by, cx, cy, dx, dy, 0, 0);
  const k1 = orientCode(ax, ay, bx, by, cx, cy);
  const k2 = orientCode(ax, ay, bx, by, dx, dy);
  const exact = k1 > 1 || k2 > 1;
  if (sameSide(k1, k2)) return result(DISJOINT, false, exact);
  const k3 = orientCode(cx, cy, dx, dy, ax, ay);
  const k4 = orientCode(cx, cy, dx, dy, bx, by);
  const relation = relationOfCodes(k1, k2, k3, k4);
  const line = relation === ON_ONE_LINE;
  return result(line ? collinearRelation(ax, ay, bx, by, cx, cy, dx, dy) : relation, line, exact || k3 > 1 || k4 > 1);
}
