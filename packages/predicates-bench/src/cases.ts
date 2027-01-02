/**
 * The cases of the bench of A5. Each case is one batch of 1000 seeded inputs of one predicate. The inputs are
 * one family of the corpus of `@mark1russell7/predicates`, or random points with a move. A use of a case gives the sum of
 * the signs of its batch.
 *
 * @packageDocumentation
 */
import { incircleInput, orientInput, points } from "@mark1russell7/predicates/corpus";
import type { Family } from "@mark1russell7/predicates/corpus";

/** The sign functions of one arm. Each function gives `-1`, `0` or `1` in the convention of `@mark1russell7/predicates`. */
export interface Signs {
  readonly orient: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => number;
  readonly incircle: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => number;
  /** The orientation of `a`, `b` and the moved point `c + t`. */
  readonly shifted: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, tx: number, ty: number) => number;
  /** The test of the moved edge `ab` and the ray from `(x, y)`: 0 for a miss, 1 for a crossing and 2 for the boundary. */
  readonly ray: (ax: number, ay: number, bx: number, by: number, x: number, y: number, tx: number, ty: number) => number;
}

/** The groups of the cases. Each group gets its own time verdict. */
export type Group = "random" | "near" | "ties" | "moved";
export const GROUPS: readonly Group[] = ["random", "near", "ties", "moved"];
/** The groups that are families of the corpus. */
const PLAIN = ["random", "near", "ties"] as const satisfies readonly Family[];

/** The seeds of each predicate and group. 8 seeds and 2 predicates give 16 cases in each group. */
export const SEEDS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** A point of a map: each coordinate has 53 bits, so its float sum with a move of 360 rounds. */
const degrees = (rnd: () => number): number => 360 * rnd() - 180;

/** The ends `a` and `b` one turn to the east, and a point with the move `(360, 0)`. The float signs of these points are correct. */
const shiftedInput = (_: Family, rnd: () => number): number[] => [degrees(rnd) + 360, degrees(rnd), degrees(rnd) + 360, degrees(rnd), degrees(rnd), degrees(rnd), 360, 0];

/** An edge with the move `(360, 0)`, and a point one turn to the east. */
const rayInput = (_: Family, rnd: () => number): number[] => [degrees(rnd), degrees(rnd), degrees(rnd), degrees(rnd), degrees(rnd) + 360, degrees(rnd), 360, 0];

/** The count of inputs of one batch. */
export const BATCH = 1000;

/** One case of the bench. */
export interface Case {
  /** The name `<predicate>/<group>/s<seed>`. */
  readonly name: string;
  readonly group: Group;
  /** This function gives the sum of the signs of the batch. */
  readonly run: () => number;
}

/** This function gives the group of a case name. */
export function groupOf(name: string): Group {
  return name.split("/")[1] as Group;
}

/**
 * This function gives the cases of one arm. Each arm uses it in its own instance of this module.
 * Thus the loops of the two arms do not share the type feedback of the engine.
 *
 * @param S - The sign functions of the arm.
 * @returns The cases, in the order of the groups, the predicates and the seeds.
 */
export function casesFor(S: Signs): Case[] {
  const out: Case[] = [];
  for (const group of PLAIN) {
    for (const seed of SEEDS) {
      const o = Float64Array.from(points(group, 100 + seed, orientInput, BATCH).flat());
      out.push({
        name: `orient2d/${group}/s${seed}`,
        group,
        run: () => {
          let sum = 0;
          for (let i = 0; i < o.length; i += 6) sum += S.orient(o[i]!, o[i + 1]!, o[i + 2]!, o[i + 3]!, o[i + 4]!, o[i + 5]!);
          return sum;
        },
      });
    }
    for (const seed of SEEDS) {
      const c = Float64Array.from(points(group, 200 + seed, incircleInput, BATCH).flat());
      out.push({
        name: `incircle/${group}/s${seed}`,
        group,
        run: () => {
          let sum = 0;
          for (let i = 0; i < c.length; i += 8) sum += S.incircle(c[i]!, c[i + 1]!, c[i + 2]!, c[i + 3]!, c[i + 4]!, c[i + 5]!, c[i + 6]!, c[i + 7]!);
          return sum;
        },
      });
    }
  }
  // Each loop has its own function, so the two predicates do not share a call site.
  for (const seed of SEEDS) {
    const m = Float64Array.from(points("random", 300 + seed, shiftedInput, BATCH).flat());
    out.push({
      name: `shifted/moved/s${seed}`,
      group: "moved",
      run: () => {
        let sum = 0;
        for (let i = 0; i < m.length; i += 8) sum += S.shifted(m[i]!, m[i + 1]!, m[i + 2]!, m[i + 3]!, m[i + 4]!, m[i + 5]!, m[i + 6]!, m[i + 7]!);
        return sum;
      },
    });
  }
  for (const seed of SEEDS) {
    const e = Float64Array.from(points("random", 400 + seed, rayInput, BATCH).flat());
    out.push({
      name: `rayEdge/moved/s${seed}`,
      group: "moved",
      run: () => {
        let sum = 0;
        for (let i = 0; i < e.length; i += 8) sum += S.ray(e[i]!, e[i + 1]!, e[i + 2]!, e[i + 3]!, e[i + 4]!, e[i + 5]!, e[i + 6]!, e[i + 7]!);
        return sum;
      },
    });
  }
  return out;
}
