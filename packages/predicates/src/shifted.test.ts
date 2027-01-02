import { describe, expect, it } from "vitest";
import { random } from "@mark1russell7/expression";
import type { Random } from "@mark1russell7/expression";
import * as Q from "@mark1russell7/rational";
import type { Rational } from "@mark1russell7/rational";
import { classifySegments, classifySegmentsShifted, compareShifted, onSegmentShifted, ORIENT_SHIFTED_BOUND, orient2dShifted, orient2dShiftedExact, orient2dShiftedSign, orient2dSign } from "./index.ts";
import type { SegmentRelation, Sign, Stage } from "./index.ts";
import { moveUlps, RUNS } from "./corpus.test-helper.ts";
import { twoSumTail } from "./expansion.ts";
import { shift, wide } from "./moved.test-helper.ts";

// The oracles use the exact rationals. They share no code with the dyadic numbers of this package.
const F = Q.fromFloat;
const MAX = Number.MAX_VALUE;

/** An exact point. */
type Point = readonly [Rational, Rational];

/** The oracle of the orientation: the exact sign of `(a - c) x (b - c)` over the rationals. */
function orientOracle(a: Point, b: Point, c: Point): Sign {
  const [acx, acy, bcx, bcy] = [Q.sub(a[0], c[0]), Q.sub(a[1], c[1]), Q.sub(b[0], c[0]), Q.sub(b[1], c[1])];
  return Q.sign(Q.sub(Q.mul(acx, bcy), Q.mul(acy, bcx)));
}

/** The order of two exact points, in the order of `x`, then of `y`. */
function compareOracle(p: Point, q: Point): number {
  return Q.compare(p[0], q[0]) || Q.compare(p[1], q[1]);
}

/** The oracle of the relation: the rule of `classifySegments` on the exact points `a`, `b`, `c + t` and `d + t`. */
function relationOracle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number, tx: number, ty: number): SegmentRelation {
  const a: Point = [F(ax), F(ay)];
  const b: Point = [F(bx), F(by)];
  const c: Point = [Q.add(F(cx), F(tx)), Q.add(F(cy), F(ty))];
  const d: Point = [Q.add(F(dx), F(tx)), Q.add(F(dy), F(ty))];
  const [o1, o2, o3, o4] = [orientOracle(a, b, c), orientOracle(a, b, d), orientOracle(c, d, a), orientOracle(c, d, b)];
  if (o1 * o2 > 0 || o3 * o4 > 0) return "disjoint";
  if (o1 === 0 && o2 === 0 && o3 === 0 && o4 === 0) {
    const [lo1, hi1] = compareOracle(a, b) <= 0 ? [a, b] : [b, a];
    const [lo2, hi2] = compareOracle(c, d) <= 0 ? [c, d] : [d, c];
    const lo = compareOracle(lo1, lo2) >= 0 ? lo1 : lo2;
    const hi = compareOracle(hi1, hi2) <= 0 ? hi1 : hi2;
    const order = compareOracle(lo, hi);
    return order < 0 ? "overlap" : order === 0 ? "touch" : "disjoint";
  }
  return o1 === 0 || o2 === 0 || o3 === 0 || o4 === 0 ? "touch" : "cross";
}

/**
 * Ten floats of the cases: a, b, c, d and t. The families are general points, points on a horizontal line and on a
 * vertical line, so each orientation is 0 while the sums round, and ends one float step from a moved end.
 */
function draw(rnd: Random): readonly [number, number, number, number, number, number, number, number, number, number] {
  const family = Math.floor(rnd() * 4);
  const tx = shift(rnd);
  const ty = rnd() < 0.7 ? 0 : wide(rnd, 100);
  if (family === 0) {
    return [wide(rnd, 400), wide(rnd, 200), wide(rnd, 400), wide(rnd, 200), wide(rnd, 400), wide(rnd, 200), wide(rnd, 400), wide(rnd, 200), tx, ty];
  }
  if (family === 1) {
    // A horizontal line y = Y with ty = 0. Each end of ab is a moved end, one float step from it, or a free value.
    // A coarse value has no rounding in a sum with a multiple of 360, so ends can be equal.
    const coarse = rnd() < 0.3;
    const value = (): number => (coarse ? Math.round(wide(rnd, 400)) / 4 : wide(rnd, 400));
    const y = wide(rnd, 200);
    const [cx, dx] = [value(), value()];
    const end = (): number => {
      const pick = rnd();
      return pick < 0.3 ? moveUlps(cx + tx, Math.floor(rnd() * 3) - 1) : pick < 0.6 ? moveUlps(dx + tx, Math.floor(rnd() * 3) - 1) : value() + tx;
    };
    return [end(), y, end(), y, cx, y, dx, y, tx, 0];
  }
  if (family === 2) {
    // A vertical line x = X: c and d have x = X - tx with no rounding, and the sums of y round.
    const x = Math.round(wide(rnd, 400));
    const t = 360 * (Math.floor(rnd() * 5) - 2);
    const sy = wide(rnd, 100);
    const [cy, dy] = [wide(rnd, 200), wide(rnd, 200)];
    const end = (): number => (rnd() < 0.5 ? moveUlps(cy + sy, Math.floor(rnd() * 3) - 1) : wide(rnd, 200));
    return [x, end(), x, end(), x - t, cy, x - t, dy, t, sy];
  }
  // A point of ab near the moved segment: the float of a moved end, a step from it, or the float midpoint.
  const [cx, cy, dx, dy] = [wide(rnd, 400), wide(rnd, 200), wide(rnd, 400), wide(rnd, 200)];
  const step = Math.floor(rnd() * 3) - 1;
  const near = rnd() < 0.5 ? ([moveUlps(cx + tx, step), cy + ty] as const) : ([(cx + dx) / 2 + tx, (cy + dy) / 2 + ty] as const);
  return [near[0], near[1], wide(rnd, 400), wide(rnd, 200), cx, cy, dx, dy, tx, ty];
}

describe("compareShifted", () => {
  it("gives the exact sign of x + t - y, also when the float sum rounds", () => {
    expect(compareShifted(0.1, 360, 360.1)).toBe(Q.compare(Q.add(F(0.1), F(360)), F(360.1)));
    // The float sum 2^53 + 1 is 2^53, and the exact sum is more.
    expect(compareShifted(2 ** 53, 1, 2 ** 53)).toBe(1);
    expect(compareShifted(2 ** 53, -1, 2 ** 53)).toBe(-1);
    expect(compareShifted(-200, 360, 160)).toBe(0);
    // The sum is a float below the largest one, and the steps of Two-Sum overflow. The exact sum is half a step lower.
    const step = 2 ** 971;
    expect(compareShifted(-1.5 * step, MAX, MAX - step)).toBe(-1);
    expect(compareShifted(MAX, -1.5 * step, MAX - step)).toBe(-1);
    expect(compareShifted(1.5 * step, -MAX, step - MAX)).toBe(1);
    // A sum that overflows is past each finite value.
    expect(compareShifted(MAX, MAX, MAX)).toBe(1);
    expect(compareShifted(0 - MAX, 0 - MAX, 0 - MAX)).toBe(-1);
    const rnd = random(31);
    for (let i = 0; i < RUNS; i++) {
      const [x, t] = [wide(rnd, 1000), shift(rnd)];
      const y = rnd() < 0.5 ? moveUlps(x + t, Math.floor(rnd() * 3) - 1) : wide(rnd, 1000);
      expect(compareShifted(x, t, y)).toBe(Q.compare(Q.add(F(x), F(t)), F(y)));
    }
  });

  it("refuses an input that is not finite", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() => compareShifted(bad, 0, 0)).toThrow(RangeError);
      expect(() => compareShifted(0, bad, 0)).toThrow(RangeError);
      expect(() => compareShifted(0, 0, bad)).toThrow(RangeError);
    }
  });
});

describe("orient2dShifted", () => {
  it("is the orientation of a, b and c + t, and of a - t, b - t and c", () => {
    const rnd = random(32);
    const stages = { filter: 0, exact: 0 };
    // The base: the float form, orient2d of the rounded moved point.
    let floatWrong = 0;
    for (let i = 0; i < RUNS; i++) {
      const [ax, ay, bx, by, cx, cy, , , tx, ty] = draw(rnd);
      const moved: Point = [Q.add(F(cx), F(tx)), Q.add(F(cy), F(ty))];
      const expected = orientOracle([F(ax), F(ay)], [F(bx), F(by)], moved);
      // The oracle moves a and b by -t in place of c by t.
      const back = orientOracle([Q.sub(F(ax), F(tx)), Q.sub(F(ay), F(ty))], [Q.sub(F(bx), F(tx)), Q.sub(F(by), F(ty))], [F(cx), F(cy)]);
      expect(back).toBe(expected);
      const result = orient2dShifted(ax, ay, bx, by, cx, cy, tx, ty);
      expect(result.sign).toBe(expected);
      expect(orient2dShiftedSign(ax, ay, bx, by, cx, cy, tx, ty)).toBe(expected);
      stages[result.stage] += 1;
      if (orient2dSign(ax, ay, bx, by, cx + tx, cy + ty) !== expected) floatWrong += 1;
    }
    console.log(`A27 orient: ${RUNS} cases, filter ${stages.filter}, exact ${stages.exact}, float form wrong ${floatWrong}`);
    expect(floatWrong).toBeGreaterThan(0);
    // The families put many points on one line, so each stage decides a part of the cases.
    expect(stages.exact).toBeGreaterThan(RUNS / 10);
    expect(stages.filter).toBeGreaterThan(RUNS / 10);
  });

  it("is orient2d of the moved point when the sums have no rounding", () => {
    expect(orient2dShifted(0, 0, 1, 0, -359.5, 1, 360, 0)).toEqual({ sign: 1, stage: "filter" });
    expect(orient2dShifted(0, 0, 1, 0, -359.5, -1, 360, 0).sign).toBe(-1);
    expect(orient2dShifted(0, 0, 1, 1, -358, 2, 360, 0).sign).toBe(0);
  });

  it("decides a moved point that is not a float, on the line through two floats", () => {
    // The point (0.1 + 360, 0) is on the line y = 0, and its float sum rounds.
    expect(orient2dShifted(0, 0, 400, 0, 0.1, 0, 360, 0)).toEqual({ sign: 0, stage: "exact" });
    // The float sum of 2^-60 and 1 is 1, so the float orientation of a, b and the moved point is 0. The exact one is not.
    expect(orient2dShifted(0, 0, 1, 1, 2 ** -60, 0, 1, 1)).toEqual({ sign: -1, stage: "exact" });
    expect(orient2dShifted(0, 0, 1, 1, 0 - 2 ** -60, 0, 1, 1)).toEqual({ sign: 1, stage: "exact" });
  });

  it("decides most moved points with a rounded sum in the filter", () => {
    // The sum 0.1 + 360 rounds, and the point is far from the line, so the filter decides.
    expect(orient2dShifted(0, 0, 400, 0, 0.1, 1, 360, 0)).toEqual({ sign: 1, stage: "filter" });
    expect(orient2dShifted(0, 0, 400, 0, 0.1, -1, 360, 0)).toEqual({ sign: -1, stage: "filter" });
    // The tail of the sum moves the point off the line through a and the float sum, so only the exact stage decides.
    const sx = 0.1 + 360;
    expect(orient2dShifted(0, 0, sx, 1, 0.1, 1, 360, 0).stage).toBe("exact");
    expect(orient2dShifted(0, 0, sx, 1, 0.1, 1, 360, 0).sign).toBe(orientOracle([F(0), F(0)], [F(sx), F(1)], [Q.add(F(0.1), F(360)), F(1)]));
  });

  it("gives the exact sign for decimal points near a line, where the float sign is wrong", () => {
    const rnd = random(35);
    const int = (n: number): number => Math.floor(rnd() * (2 * n + 1)) - n;
    let wrong = 0;
    let worst = 0;
    for (let i = 0; i < 4 * RUNS; i++) {
      // The points a, b and c + t are on one line in decimals of one digit, and each coordinate and each sum rounds.
      const [px, py, ux, uy, m, k, gx, gy] = [int(10), int(10), int(10), int(10), int(5), int(4), int(10), int(10)];
      const [ax, ay, bx, by] = [px / 10, py / 10, (px + m * ux) / 10, (py + m * uy) / 10];
      const [cx, cy, tx, ty] = [(px + k * ux - gx) / 10, (py + k * uy - gy) / 10, gx / 10, gy / 10];
      const exact = orientOracle([F(ax), F(ay)], [F(bx), F(by)], [Q.add(F(cx), F(tx)), Q.add(F(cy), F(ty))]);
      expect(orient2dShifted(ax, ay, bx, by, cx, cy, tx, ty).sign, JSON.stringify([ax, ay, bx, by, cx, cy, tx, ty])).toBe(exact);
      expect(orient2dShiftedExact(ax, ay, bx, by, cx, cy, tx, ty)).toBe(exact);
      const [sx, sy] = [cx + tx, cy + ty];
      const [ex, ey] = [twoSumTail(cx, tx, sx), twoSumTail(cy, ty, sy)];
      if (ex === 0 && ey === 0) continue;
      const [left, right] = [(ax - sx) * (by - sy), (ay - sy) * (bx - sx)];
      const over = Math.abs(left - right) - 2 * (Math.abs((ay - by) * ex) + Math.abs((bx - ax) * ey));
      if (over <= 0 || Math.sign(left - right) === exact) continue;
      wrong += 1;
      worst = Math.max(worst, over / (Math.abs(left) + Math.abs(right)) / ORIENT_SHIFTED_BOUND);
    }
    // The term of the tails alone gives wrong signs here, so the relative bound has work to do.
    expect(wrong).toBeGreaterThan(RUNS / 50);
    expect(worst).toBeGreaterThan(0.15);
  });

  it("decides two equal points a and b with no exact stage, as orient2d", () => {
    expect(orient2dShifted(0.1, 0.3, 0.1, 0.3, 0.1, 0.3, 360, 0.7)).toEqual({ sign: 0, stage: "filter" });
  });

  it("decides a moved point whose float sum overflows", () => {
    expect(orient2dShifted(0, 0, 1, 0, MAX, 1, MAX, 0)).toEqual({ sign: 1, stage: "exact" });
    expect(orient2dShifted(0, 0, 1, 0, MAX, -1, MAX, 0)).toEqual({ sign: -1, stage: "exact" });
  });

  it("refuses an input that is not finite", () => {
    for (let index = 0; index < 8; index++) {
      const values = [0, 0, 1, 0, 0, 1, 0, 0];
      values[index] = Number.NaN;
      expect(() => orient2dShifted(...(values as [number, number, number, number, number, number, number, number]))).toThrow(RangeError);
      // With a move that rounds, the shifted filter reads the input first.
      const moved = [0.1, 0.1, 1, 0.2, 0.1, 1, 360, 360];
      for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        moved[index] = bad;
        expect(() => orient2dShifted(...(moved as [number, number, number, number, number, number, number, number])), `${bad} at ${index}`).toThrow(RangeError);
      }
      values[index] = Number.POSITIVE_INFINITY;
      expect(() => orient2dShiftedSign(...(values as [number, number, number, number, number, number, number, number]))).toThrow(RangeError);
    }
  });
});

describe("onSegmentShifted", () => {
  it("is the exact test of a point on the moved closed segment", () => {
    const rnd = random(36);
    const seen = { on: 0, off: 0 };
    for (let i = 0; i < RUNS; i++) {
      const [x, y, , , ax, ay, bx, by, tx, ty] = draw(rnd);
      const [a, b] = [[Q.add(F(ax), F(tx)), Q.add(F(ay), F(ty))] as const, [Q.add(F(bx), F(tx)), Q.add(F(by), F(ty))] as const];
      const p: Point = [F(x), F(y)];
      const between = (axis: 0 | 1): boolean => Q.compare(a[axis], p[axis]) * Q.compare(b[axis], p[axis]) <= 0;
      const expected = orientOracle(a, b, p) === 0 && between(0) && between(1);
      const name = JSON.stringify([ax, ay, bx, by, x, y, tx, ty]);
      expect(onSegmentShifted(ax, ay, bx, by, x, y, tx, ty), name).toBe(expected);
      expect(onSegmentShifted(bx, by, ax, ay, x, y, tx, ty), name).toBe(expected);
      seen[expected ? "on" : "off"] += 1;
    }
    expect(seen.on).toBeGreaterThan(0);
    expect(seen.off).toBeGreaterThan(0);
  });

  it("has its two ends, and not the rest of its line", () => {
    for (const [x, on] of [[360, true], [361, true], [362, true], [359, false], [363, false]] as const) expect(onSegmentShifted(0, 0, 2, 2, x, x - 360, 360, 0)).toBe(on);
    expect(onSegmentShifted(0, 0, 2, 2, 361, 1.5, 360, 0)).toBe(false);
    expect(onSegmentShifted(1, 1, 1, 1, 361, 1, 360, 0)).toBe(true);
    expect(onSegmentShifted(0, 0, 400, 0, 0.1 + 360, 0, 360, 0)).toBe(true);
  });

  it("refuses an input that is not finite, and names it", () => {
    for (const [index, name] of ["ax", "ay", "bx", "by", "x", "y", "tx", "ty"].entries()) {
      const values = [0, 0, 1, 1, 5, 9, 0, 0];
      values[index] = Number.POSITIVE_INFINITY;
      expect(() => onSegmentShifted(...(values as [number, number, number, number, number, number, number, number]))).toThrow(`${name} is Infinity`);
    }
  });
});

describe("classifySegmentsShifted", () => {
  it("gives the stage of the orientations that it needs", () => {
    const rnd = random(37);
    const seen: Record<Stage, number> = { filter: 0, exact: 0 };
    for (let i = 0; i < RUNS; i++) {
      const [ax, ay, bx, by, cx, cy, dx, dy, tx, ty] = draw(rnd);
      if (tx === 0 && ty === 0) continue;
      const first = [orient2dShifted(ax, ay, bx, by, cx, cy, tx, ty), orient2dShifted(ax, ay, bx, by, dx, dy, tx, ty)] as const;
      const second = [orient2dShifted(cx, cy, dx, dy, ax, ay, 0 - tx, 0 - ty), orient2dShifted(cx, cy, dx, dy, bx, by, 0 - tx, 0 - ty)] as const;
      const needed = first[0].sign * first[1].sign > 0 ? first : [...first, ...second];
      const expected: Stage = needed.some((r) => r.stage === "exact") ? "exact" : "filter";
      expect(classifySegmentsShifted(ax, ay, bx, by, cx, cy, dx, dy, tx, ty).stage, JSON.stringify([ax, ay, bx, by, cx, cy, dx, dy, tx, ty])).toBe(expected);
      seen[expected] += 1;
    }
    expect(seen.filter).toBeGreaterThan(0);
    expect(seen.exact).toBeGreaterThan(0);
  });

  it("is the rule of classifySegments on the exact moved points", () => {
    const rnd = random(33);
    const seen = new Map<string, number>();
    // The base: the float form, classifySegments of the rounded moved points.
    let floatWrong = 0;
    for (let i = 0; i < RUNS; i++) {
      const [ax, ay, bx, by, cx, cy, dx, dy, tx, ty] = draw(rnd);
      const result = classifySegmentsShifted(ax, ay, bx, by, cx, cy, dx, dy, tx, ty);
      const expected = relationOracle(ax, ay, bx, by, cx, cy, dx, dy, tx, ty);
      expect(result.relation, JSON.stringify([ax, ay, bx, by, cx, cy, dx, dy, tx, ty])).toBe(expected);
      if (classifySegments(ax, ay, bx, by, cx + tx, cy + ty, dx + tx, dy + ty).relation !== expected) floatWrong += 1;
      const key = `${result.relation}${result.collinear ? " collinear" : ""}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    console.log(`A27 classify: ${RUNS} cases, float form wrong ${floatWrong}, relations ${JSON.stringify(Object.fromEntries(seen))}`);
    // Each relation occurs, and the collinear relations too, so the oracle tests each branch.
    for (const key of ["disjoint", "cross", "touch", "disjoint collinear", "touch collinear", "overlap collinear"]) expect(seen.get(key) ?? 0, key).toBeGreaterThan(0);
    expect(floatWrong).toBeGreaterThan(0);
  });

  it("is classifySegments of the moved floats when the sums have no rounding", () => {
    const rnd = random(34);
    for (let i = 0; i < RUNS; i++) {
      // Integers and halves plus a multiple of 360 have no rounding.
      const value = (): number => Math.round(wide(rnd, 40)) / 2;
      const [ax, ay, bx, by, cx, cy, dx, dy] = [value(), value(), value(), value(), value(), value(), value(), value()];
      const tx = 360 * (Math.floor(rnd() * 5) - 2);
      expect(classifySegmentsShifted(ax, ay, bx, by, cx, cy, dx, dy, tx, 0).relation).toBe(classifySegments(ax, ay, bx, by, cx + tx, cy, dx + tx, dy).relation);
      expect(classifySegmentsShifted(ax, ay, bx, by, cx, cy, dx, dy, 0, 0)).toBe(classifySegments(ax, ay, bx, by, cx, cy, dx, dy));
    }
  });

  it("orders the ends of collinear segments by the exact moved values", () => {
    // On the line y = 0: the moved segment goes from 0.1 + 360 to 1 + 360, and the float 360.1 is not 0.1 + 360.
    const exactEnd = Q.add(F(0.1), F(360));
    const relations = [-1, 0, 1].map((step) => {
      const end = moveUlps(0.1 + 360, step);
      const result = classifySegmentsShifted(300, 0, end, 0, 0.1, 0, 1, 0, 360, 0);
      expect(result.collinear).toBe(true);
      const order = Q.compare(F(end), exactEnd);
      expect(result.relation).toBe(order < 0 ? "disjoint" : order === 0 ? "touch" : "overlap");
      return result.relation;
    });
    // The exact end is between two floats, so one float gives "disjoint" and the next one gives "overlap".
    expect(relations[0]).toBe("disjoint");
    expect(relations[2]).toBe("overlap");
  });

  it("refuses an input that is not finite", () => {
    expect(() => classifySegmentsShifted(0, 0, 1, 1, 0, 1, 1, 0, Number.NaN, 0)).toThrow(RangeError);
    for (const [index, name] of ["ax", "ay", "bx", "by", "cx", "cy", "dx", "dy", "tx", "ty"].entries()) {
      const p: Parameters<typeof classifySegmentsShifted> = [0, 0, 2, 2, 0, 2, 2, 0, 0.1, 0];
      p[index] = Number.NaN;
      expect(() => classifySegmentsShifted(...p)).toThrow(`and ${name} is NaN.`);
    }
    for (const [index, name] of ["ax", "ay", "bx", "by", "cx", "cy", "tx", "ty"].entries()) {
      const p: Parameters<typeof orient2dShiftedExact> = [0, 0, 2, 2, 0, 2, 0.1, 0];
      p[index] = Number.NaN;
      expect(() => orient2dShiftedExact(...p)).toThrow(`and ${name} is NaN.`);
    }
    expect(() => classifySegmentsShifted(0, 0, 1, 1, 0, 1, Number.POSITIVE_INFINITY, 0, 360, 0)).toThrow(RangeError);
  });
});
