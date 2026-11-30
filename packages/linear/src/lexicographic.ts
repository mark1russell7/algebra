/**
 * Lexicographic objectives: a list of objectives, each optimized in turn while the earlier optima stay as equalities.
 *
 * @packageDocumentation
 */
import type { Rational } from "@mark1russell7/rational";
import { checkShape, type Constraint, type LinearProgram, type LinearProgramResult, type Sense } from "./program.ts";
import { solveCounted, warmStages } from "./simplex.ts";
import type { Vector } from "./vector.ts";

/** One objective of a lexicographic program. */
export interface Objective {
  readonly sense: Sense;
  readonly coefficients: Vector;
}

/**
 * One stage of a lexicographic solve: its program, with the earlier optima as equality rows, and its result with a certificate.
 * The field `pivots` gives the count of simplex pivots of the stage. The count is a measure of the work of the stage.
 */
export interface LexicographicStage {
  readonly program: LinearProgram;
  readonly result: LinearProgramResult;
  readonly pivots?: number | undefined;
}

/**
 * The options of `solveLexicographic`. With `warm: true`, the stages share one tableau. A later stage starts from the optimal
 * basis of the stage before it, and it has no phase 1. The values of the stages stay the same. If the last objective has a
 * tie, the point `x` can be a different optimal point. The default is `false`, and it keeps the cold solve of each stage.
 */
export interface LexicographicOptions {
  readonly warm?: boolean | undefined;
}

/**
 * The result of `solveLexicographic`. The status `optimal` gives the last point and the optimum of each objective. The status
 * `infeasible` or `unbounded` comes from the last stage, and its result has the certificate. `checkCertificate` examines each
 * stage with its program.
 */
export type LexicographicResult =
  | { readonly status: "optimal"; readonly x: Vector; readonly values: readonly Rational[]; readonly stages: readonly LexicographicStage[] }
  | { readonly status: "infeasible" | "unbounded"; readonly stages: readonly LexicographicStage[] };

/**
 * This function optimizes the objectives in their order, subject to the constraint rows and `x >= 0`. Stage `k` holds the
 * optimum of each earlier objective as an equality row. The function stops at the first stage with no optimum.
 * Only the first stage can be infeasible. A later stage can be unbounded after optimal stages, because its objective is new.
 *
 * The option `warm` keeps one tableau for all stages. Each stage result passes `checkCertificate` with its recorded program.
 *
 * @throws {RangeError} The list of objectives is empty, or a row has a length that is not the length of the first objective.
 */
export function solveLexicographic(constraints: readonly Constraint[], objectives: readonly Objective[], options: LexicographicOptions = {}): LexicographicResult {
  if (objectives.length === 0) throw new RangeError("linear: a lexicographic program needs one objective or more");
  const warm = options.warm === true ? warmStages(constraints) : undefined;
  const stages: LexicographicStage[] = [];
  const rows: Constraint[] = [...constraints];
  const values: Rational[] = [];
  let x: Vector = [];
  for (const objective of objectives) {
    const program: LinearProgram = { sense: objective.sense, objective: objective.coefficients, constraints: [...rows] };
    if (warm !== undefined) checkShape(program);
    const { result, pivots } = warm === undefined ? solveCounted(program) : warm.stage(objective.sense, objective.coefficients);
    stages.push({ program, result, pivots });
    if (result.status !== "optimal") return { status: result.status, stages };
    x = result.x;
    values.push(result.value);
    rows.push({ coefficients: objective.coefficients, relation: "=", rhs: result.value });
  }
  return { status: "optimal", x, values, stages };
}
