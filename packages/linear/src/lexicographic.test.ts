import { equals, type Rational, rational } from "@mark1russell7/rational";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bruteForce, feasible, programs, RUNS } from "./brute.test-helper.ts";
import {
  checkCertificate,
  type Constraint,
  dot,
  type LexicographicResult,
  linearProgram,
  type Objective,
  solveLexicographic,
  vector,
} from "./index.ts";

describe("lexicographic objectives", () => {
  it("breaks a tie of the first objective with the second", () => {
    const { constraints } = linearProgram({
      sense: "max",
      objective: [0, 0],
      constraints: [
        { coefficients: [1, 1], relation: "<=", rhs: 4 },
        { coefficients: [1, 0], relation: "<=", rhs: 3 },
      ],
    });
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1, 1]) },
      { sense: "min", coefficients: vector([1, 0]) },
    ];
    const r = solveLexicographic(constraints, objectives);
    expect(r).toMatchObject({ status: "optimal", x: vector([0, 4]), values: [rational(4n), rational(0n)] });
    for (const stage of r.stages) expect(checkCertificate(stage.program, stage.result).valid).toBe(true);
  });

  it("stops at a stage with no optimum", () => {
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1, 0]) },
      { sense: "max", coefficients: vector([0, 1]) },
    ];
    const rows = linearProgram({ sense: "max", objective: [0, 0], constraints: [{ coefficients: [1, 0], relation: "<=", rhs: 2 }] }).constraints;
    const r = solveLexicographic(rows, objectives);
    expect(r.status).toBe("unbounded");
    expect(r.stages).toHaveLength(2);
    expect(() => solveLexicographic(rows, [])).toThrow(RangeError);
  });

  it("gives a valid certificate at each stage, the optimum of the enumeration, and holds each earlier optimum", async () => {
    const cases = programs({ equalities: true }).chain((p) =>
      fc.tuple(
        fc.constant(p),
        fc.array(fc.integer({ min: -3, max: 3 }).map((k) => rational(BigInt(k))), {
          minLength: p.objective.length,
          maxLength: p.objective.length,
        }),
        fc.constantFrom<"max" | "min">("max", "min"),
      ),
    );
    await fc.assert(
      fc.property(cases, ([p, second, sense]) => {
        const objectives: Objective[] = [
          { sense: p.sense, coefficients: p.objective },
          { sense, coefficients: second },
        ];
        const r = solveLexicographic(p.constraints, objectives);
        for (const stage of r.stages) {
          const check = checkCertificate(stage.program, stage.result);
          if (!check.valid) throw new Error(check.failures.join("; "));
          const oracle = bruteForce(stage.program);
          if (oracle.status !== stage.result.status) return false;
          if (oracle.status === "optimal" && stage.result.status === "optimal" && !equals(oracle.value, stage.result.value)) return false;
        }
        if (r.status !== "optimal") return true;
        return objectives.every((o, k) => equals(dot(o.coefficients, r.x), r.values[k]!));
      }),
      RUNS,
    );
  });
});

/** The count of pivots of all stages of a result. */
const pivotsOf = (r: LexicographicResult): number => r.stages.reduce((sum, stage) => sum + (stage.pivots ?? 0), 0);

/** This function throws with the failures if checkCertificate refuses the certificate of a stage. */
function expectCertificates(r: LexicographicResult): void {
  for (const stage of r.stages) {
    const check = checkCertificate(stage.program, stage.result);
    if (!check.valid) throw new Error(check.failures.join("; "));
  }
}

interface Solves {
  readonly cold: LexicographicResult;
  readonly warm: LexicographicResult;
}

/** This function solves cold and warm. It expects the same statuses, programs and values, and a warm point that keeps each value. */
function compareWarm(constraints: readonly Constraint[], objectives: readonly Objective[]): Solves {
  const cold = solveLexicographic(constraints, objectives);
  const warm = solveLexicographic(constraints, objectives, { warm: true });
  expectCertificates(warm);
  expect(warm.status).toBe(cold.status);
  expect(warm.stages.map((stage) => stage.program)).toEqual(cold.stages.map((stage) => stage.program));
  expect(warm.stages[0]).toEqual(cold.stages[0]);
  warm.stages.forEach((stage, k) => {
    const other = cold.stages[k]!.result;
    expect(stage.result.status).toBe(other.status);
    if (stage.result.status === "optimal" && other.status === "optimal") expect(equals(stage.result.value, other.value)).toBe(true);
    expect(stage.pivots).toBeTypeOf("number");
  });
  if (warm.status === "optimal" && cold.status === "optimal") {
    expect(feasible(constraints, warm.x)).toBe(true);
    objectives.forEach((o, k) => {
      expect(equals(warm.values[k]!, cold.values[k]!)).toBe(true);
      expect(equals(dot(o.coefficients, warm.x), warm.values[k]!)).toBe(true);
    });
  }
  return { cold, warm };
}

const integers = (min: number, max: number): fc.Arbitrary<Rational> => fc.integer({ min, max }).map((k) => rational(BigInt(k)));

describe("the warm start of the lexicographic stages", () => {
  it("gives the statuses and values of the cold solve, with a valid certificate at each stage", async () => {
    const cases = fc.oneof(programs({ equalities: true }), programs({ degenerate: true, equalities: true })).chain((p) =>
      fc.tuple(
        fc.constant(p),
        fc.array(
          fc.record({
            sense: fc.constantFrom<"max" | "min">("max", "min"),
            coefficients: fc.array(integers(-3, 3), { minLength: p.objective.length, maxLength: p.objective.length }),
          }),
          { minLength: 1, maxLength: 3 },
        ),
      ),
    );
    const seen = { optimal: 0, infeasible: 0, unbounded: 0 };
    await fc.assert(
      fc.property(cases, ([p, more]) => {
        const { warm } = compareWarm(p.constraints, [{ sense: p.sense, coefficients: p.objective }, ...more]);
        seen[warm.status]++;
      }),
      { ...RUNS, numRuns: Math.min(RUNS.numRuns, 100) },
    );
    expect(seen.optimal).toBeGreaterThan(0);
  });

  it("uses fewer pivots than the cold solve on a family with 3 objectives", async () => {
    const family = await fc.sample(
      fc.record({
        constraints: fc.array(
          fc.record({
            coefficients: fc.array(integers(1, 6), { minLength: 4, maxLength: 4 }),
            relation: fc.constant<"<=">("<="),
            rhs: integers(10, 30),
          }),
          { minLength: 3, maxLength: 3 },
        ),
        objectives: fc.array(
          fc.record({ sense: fc.constant<"max">("max"), coefficients: fc.array(integers(1, 5), { minLength: 4, maxLength: 4 }) }),
          { minLength: 3, maxLength: 3 },
        ),
      }),
      { seed: 0x9a7e, numRuns: 12 },
    );
    let cold = 0;
    let warm = 0;
    for (const { constraints, objectives } of family) {
      const r = compareWarm(constraints, objectives);
      expect(r.warm.status).toBe("optimal");
      cold += pivotsOf(r.cold);
      warm += pivotsOf(r.warm);
    }
    expect(warm).toBeLessThan(cold);
  });

  it("keeps the values on a tie of the last objective", () => {
    const { constraints } = linearProgram({
      sense: "max",
      objective: [0, 0, 0],
      constraints: [
        { coefficients: [1, 1, 1], relation: "<=", rhs: 4 },
        { coefficients: [1, 0, 0], relation: "<=", rhs: 3 },
      ],
    });
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1, 1, 1]) },
      { sense: "max", coefficients: vector([1, 1, 0]) },
      { sense: "min", coefficients: vector([0, 0, 0]) },
    ];
    const { warm } = compareWarm(constraints, objectives);
    expect(warm).toMatchObject({ status: "optimal", values: [rational(4n), rational(4n), rational(0n)] });
  });

  it("keeps the default cold solve", () => {
    const { constraints } = linearProgram({
      sense: "max",
      objective: [0, 0],
      constraints: [
        { coefficients: [1, 1], relation: "<=", rhs: 4 },
        { coefficients: [1, 0], relation: "<=", rhs: 3 },
      ],
    });
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1, 1]) },
      { sense: "min", coefficients: vector([1, 0]) },
    ];
    expect(solveLexicographic(constraints, objectives, { warm: false })).toEqual(solveLexicographic(constraints, objectives));
    const { warm } = compareWarm(constraints, objectives);
    expect(warm).toMatchObject({ status: "optimal", values: [rational(4n), rational(0n)] });
  });

  it("stops at an unbounded later stage with a direction that keeps the earlier optimum", () => {
    const rows = linearProgram({ sense: "max", objective: [0, 0], constraints: [{ coefficients: [1, 0], relation: "<=", rhs: 2 }] }).constraints;
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1, 0]) },
      { sense: "max", coefficients: vector([0, 1]) },
    ];
    const { warm } = compareWarm(rows, objectives);
    expect(warm.status).toBe("unbounded");
    expect(warm.stages).toHaveLength(2);
    expect(warm.stages[1]!.result).toEqual({ status: "unbounded", x: vector([2, 0]), direction: vector([0, 1]) });
    expect(() => solveLexicographic(rows, [], { warm: true })).toThrow(RangeError);
  });

  it("stops at an infeasible first stage as the cold solve does", () => {
    const rows = linearProgram({
      sense: "max",
      objective: [0],
      constraints: [
        { coefficients: [1], relation: ">=", rhs: 2 },
        { coefficients: [1], relation: "<=", rhs: 1 },
      ],
    }).constraints;
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1]) },
      { sense: "min", coefficients: vector([1]) },
    ];
    const { cold, warm } = compareWarm(rows, objectives);
    expect(warm.status).toBe("infeasible");
    expect(warm).toEqual(cold);
  });

  it("refuses a later objective with the wrong length, as the cold solve does", () => {
    const rows = linearProgram({ sense: "max", objective: [0, 0], constraints: [{ coefficients: [1, 1], relation: "<=", rhs: 2 }] }).constraints;
    const objectives: Objective[] = [
      { sense: "max", coefficients: vector([1, 0]) },
      { sense: "max", coefficients: vector([1]) },
    ];
    expect(() => solveLexicographic(rows, objectives)).toThrow(RangeError);
    expect(() => solveLexicographic(rows, objectives, { warm: true })).toThrow(RangeError);
  });
});
