/**
 * The exact two-phase simplex. The rule of Bland selects each pivot, so the method ends on each program.
 *
 * @packageDocumentation
 */
import { type Rational, add, compare, div, inverse, mul, neg, ONE, sign, sub, ZERO } from "@mark1russell7/rational";
import { solve } from "./matrix.ts";
import { checkShape, type Constraint, type LinearProgram, type LinearProgramResult, type Relation, type Sense } from "./program.ts";
import { dot, type Vector } from "./vector.ts";

/**
 * The rule that selects the entering column. `"bland"` takes the column with the smallest index that improves the objective.
 * `"largest"` takes the column with the largest reduced cost, with the smallest index on a tie. The rule `"largest"` can cycle
 * on a degenerate program, and the tests use it only to show that cycle.
 *
 * @internal
 */
export type PivotRule = "bland" | "largest";

/** The program in equality form: `rows z = rhs`, `z >= 0`, with `rhs >= 0`. */
interface StandardForm {
  /** The original columns, then one slack or surplus column for each inequality row, then one artificial column for each row that needs one. */
  readonly rows: readonly (readonly Rational[])[];
  readonly rhs: readonly Rational[];
  /** The rows that the form multiplies by -1, so that their right side is not negative. */
  readonly flipped: readonly boolean[];
  /** The first basis: the slack column of a `<=` row, or the artificial column of the row. */
  readonly basis: readonly number[];
  /** The count of columns that are not artificial. */
  readonly structural: number;
  /** The count of all columns. */
  readonly total: number;
}

/** The working tableau: the rows in the form of the current basis. */
interface Tableau {
  readonly rows: Rational[][];
  readonly rhs: Rational[];
  readonly basis: number[];
}

const FLIP: Readonly<Record<Relation, Relation>> = { "<=": ">=", ">=": "<=", "=": "=" };

function standardForm(program: LinearProgram): StandardForm {
  const n = program.objective.length;
  const rels = program.constraints.map((c) => (sign(c.rhs) < 0 ? FLIP[c.relation] : c.relation));
  const slacks = rels.filter((r) => r !== "=").length;
  const artificials = rels.filter((r) => r !== "<=").length;
  const structural = n + slacks;
  const total = structural + artificials;
  const rows: Rational[][] = [];
  const rhs: Rational[] = [];
  const flipped: boolean[] = [];
  const basis: number[] = [];
  let slack = n;
  let artificial = structural;
  program.constraints.forEach((c, i) => {
    const flip = sign(c.rhs) < 0;
    const row: Rational[] = new Array<Rational>(total).fill(ZERO);
    c.coefficients.forEach((v, j) => {
      row[j] = flip ? neg(v) : v;
    });
    const rel = rels[i]!;
    if (rel === "<=") {
      row[slack] = ONE;
      basis.push(slack++);
    } else {
      if (rel === ">=") row[slack++] = neg(ONE);
      row[artificial] = ONE;
      basis.push(artificial++);
    }
    rows.push(row);
    rhs.push(flip ? neg(c.rhs) : c.rhs);
    flipped.push(flip);
  });
  return { rows, rhs, flipped, basis, structural, total };
}

function pivot(t: Tableau, p: number, q: number): void {
  const scale = inverse(t.rows[p]![q]!);
  const pivotRow = t.rows[p]!.map((v) => mul(v, scale));
  const pivotRhs = mul(t.rhs[p]!, scale);
  t.rows[p] = pivotRow;
  t.rhs[p] = pivotRhs;
  for (let i = 0; i < t.rows.length; i++) {
    const f = t.rows[i]![q]!;
    if (i === p || sign(f) === 0) continue;
    t.rows[i] = t.rows[i]!.map((v, j) => sub(v, mul(f, pivotRow[j]!)));
    t.rhs[i] = sub(t.rhs[i]!, mul(f, pivotRhs));
  }
  t.basis[p] = q;
}

/** This function gives the reduced cost `c_j - c_B B^-1 A_j` of each column, for a maximization. */
function reducedCosts(t: Tableau, cost: readonly Rational[]): Rational[] {
  const r = [...cost];
  t.rows.forEach((row, i) => {
    const cb = cost[t.basis[i]!]!;
    if (sign(cb) === 0) return;
    for (let j = 0; j < r.length; j++) r[j] = sub(r[j]!, mul(cb, row[j]!));
  });
  return r;
}

type Phase = { readonly kind: "optimal" } | { readonly kind: "unbounded"; readonly column: number } | { readonly kind: "cycle" };

const basisKey = (basis: readonly number[]): string => [...basis].sort((a, b) => a - b).join(",");

/**
 * This function maximizes `cost · z` from the current basis. Only the columns below `allowed` can enter. A column with the
 * entry `true` in `banned` cannot enter.
 */
function runPhase(
  t: Tableau,
  cost: readonly Rational[],
  allowed: number,
  rule: PivotRule,
  count: { pivots: number },
  banned: readonly boolean[] = [],
): Phase {
  const seen = new Set<string>([basisKey(t.basis)]);
  for (;;) {
    const r = reducedCosts(t, cost);
    let q = -1;
    for (let j = 0; j < allowed; j++) {
      if (banned[j] === true || sign(r[j]!) <= 0) continue;
      if (rule === "bland") {
        q = j;
        break;
      }
      if (q < 0 || compare(r[j]!, r[q]!) > 0) q = j;
    }
    if (q < 0) return { kind: "optimal" };
    let p = -1;
    let best = ZERO;
    t.rows.forEach((row, i) => {
      const a = row[q]!;
      if (sign(a) <= 0) return;
      const ratio = div(t.rhs[i]!, a);
      const order = p < 0 ? -1 : compare(ratio, best);
      if (order < 0 || (order === 0 && t.basis[i]! < t.basis[p]!)) {
        p = i;
        best = ratio;
      }
    });
    if (p < 0) return { kind: "unbounded", column: q };
    pivot(t, p, q);
    count.pivots++;
    // A deterministic rule that meets a basis again repeats its cycle forever. The rule of Bland does not meet a basis again.
    const key = basisKey(t.basis);
    if (seen.has(key)) return { kind: "cycle" };
    seen.add(key);
  }
}

/** This function gives the dual of the basis in the rows of the program: the solution of `B^T y = c_B`, with the flips undone. */
function dualOf(form: StandardForm, basis: readonly number[], cost: readonly Rational[]): Rational[] {
  if (basis.length === 0) return [];
  const bt = basis.map((col) => form.rows.map((row) => row[col]!));
  const solved = solve(bt, basis.map((col) => cost[col]!));
  if (solved.status !== "solved") throw new Error("linear: internal error, the basis is singular");
  return solved.x.map((y, i) => (form.flipped[i] ? neg(y) : y));
}

/** This function gives the first `n` entries of the basic solution of the tableau. */
function pointOf(t: Tableau, n: number): Rational[] {
  const x: Rational[] = new Array<Rational>(n).fill(ZERO);
  t.basis.forEach((col, i) => {
    if (col < n) x[col] = t.rhs[i]!;
  });
  return x;
}

/** This function gives the cost of a phase 2 as a maximization: the objective, or its negative for `"min"`, and 0 on the other columns. */
function phaseTwoCost(sense: Sense, objective: Vector, total: number): Rational[] {
  const max = sense === "max";
  return Array.from({ length: total }, (_, j) => (j < objective.length ? (max ? objective[j]! : neg(objective[j]!)) : ZERO));
}

/** This function gives the result of an unbounded phase 2: the basic point and the direction of the entering column `q`. */
function unboundedResult(t: Tableau, n: number, q: number): LinearProgramResult {
  const direction: Rational[] = new Array<Rational>(n).fill(ZERO);
  if (q < n) direction[q] = ONE;
  t.basis.forEach((col, i) => {
    if (col < n) direction[col] = neg(t.rows[i]![q]!);
  });
  return { status: "unbounded", x: pointOf(t, n), direction };
}

/** The end of phase 1: the tableau of a feasible basis, the Farkas ray of an infeasible program, or a cycle. */
type Start =
  | { readonly kind: "ready"; readonly form: StandardForm; readonly t: Tableau }
  | { readonly kind: "infeasible"; readonly ray: Rational[] }
  | { readonly kind: "cycle" };

/** This function makes the standard form and the tableau, and it does phase 1. Each pivot adds 1 to `count`. */
function phaseOne(program: LinearProgram, rule: PivotRule, count: { pivots: number }): Start {
  const form = standardForm(program);
  const t: Tableau = { rows: form.rows.map((row) => [...row]), rhs: [...form.rhs], basis: [...form.basis] };
  if (form.total === form.structural) return { kind: "ready", form, t };
  // Phase 1: maximize the negative sum of the artificial columns.
  const cost = Array.from({ length: form.total }, (_, j) => (j >= form.structural ? neg(ONE) : ZERO));
  const phase = runPhase(t, cost, form.total, rule, count);
  if (phase.kind === "cycle") return { kind: "cycle" };
  let value = ZERO;
  t.basis.forEach((col, i) => {
    value = sub(value, col >= form.structural ? t.rhs[i]! : ZERO);
  });
  if (sign(value) < 0) return { kind: "infeasible", ray: dualOf(form, t.basis, cost) };
  // Each artificial column in the basis has the value 0. Move it out on a column that is not artificial, if the row has one.
  t.basis.forEach((col, i) => {
    if (col < form.structural) return;
    const j = t.rows[i]!.findIndex((v, k) => k < form.structural && sign(v) !== 0);
    if (j < 0) return;
    pivot(t, i, j);
    count.pivots++;
  });
  return { kind: "ready", form, t };
}

/**
 * The run of the simplex with a pivot rule: the result, or a cycle, and the count of pivots.
 *
 * @internal
 */
export type SimplexRun =
  | { readonly cycled: false; readonly result: LinearProgramResult; readonly pivots: number }
  | { readonly cycled: true; readonly pivots: number };

/**
 * This function solves a program with a pivot rule. The public `solveLinearProgram` uses the rule of Bland. The count of
 * pivots includes the pivots that move an artificial column out of the basis after phase 1.
 *
 * @internal
 */
export function runSimplex(program: LinearProgram, rule: PivotRule): SimplexRun {
  checkShape(program);
  const n = program.objective.length;
  const count = { pivots: 0 };
  const start = phaseOne(program, rule, count);
  if (start.kind === "cycle") return { cycled: true, pivots: count.pivots };
  if (start.kind === "infeasible") return { cycled: false, result: { status: "infeasible", ray: start.ray }, pivots: count.pivots };
  const { form, t } = start;

  // Phase 2: the objective, as a maximization. An artificial column cannot enter, and a row that keeps one is redundant.
  const cost = phaseTwoCost(program.sense, program.objective, form.total);
  const phase = runPhase(t, cost, form.structural, rule, count);
  if (phase.kind === "cycle") return { cycled: true, pivots: count.pivots };
  if (phase.kind === "unbounded") return { cycled: false, result: unboundedResult(t, n, phase.column), pivots: count.pivots };
  const x = pointOf(t, n);
  const dual = dualOf(form, t.basis, cost);
  return {
    cycled: false,
    result: { status: "optimal", x, value: dot(program.objective, x), dual: program.sense === "max" ? dual : dual.map(neg) },
    pivots: count.pivots,
  };
}

/**
 * The result of one solve and the count of its pivots.
 *
 * @internal
 */
export interface CountedResult {
  readonly result: LinearProgramResult;
  readonly pivots: number;
}

/**
 * This function solves a program with the rule of Bland, and it gives the count of pivots with the result.
 *
 * @internal
 */
export function solveCounted(program: LinearProgram): CountedResult {
  const run = runSimplex(program, "bland");
  if (run.cycled) throw new Error("linear: internal error, the rule of Bland met a basis again");
  return { result: run.result, pivots: run.pivots };
}

/**
 * This function solves a linear program exactly with the two-phase simplex and the rule of Bland. The result has a certificate
 * that `checkCertificate` examines.
 *
 * @throws {RangeError} A constraint row has a length that is not the length of the objective.
 */
export function solveLinearProgram(program: LinearProgram): LinearProgramResult {
  return solveCounted(program).result;
}

/** One optimal stage of a warm solve: its cost as a maximization, its sense and the columns that it banned. */
interface WarmEarlier {
  readonly cost: readonly Rational[];
  readonly sense: Sense;
  readonly banned: readonly number[];
}

/**
 * The stages of a warm lexicographic solve on one tableau. Each call of `stage` optimizes the next objective, and it gives the
 * result of the stage program and the count of pivots. Use `stage` again only after an optimal stage.
 *
 * @internal
 */
export interface WarmStages {
  readonly stage: (sense: Sense, objective: Vector) => CountedResult;
}

/**
 * This function gives the dual of a warm stage for its recorded program: the constraint rows, then one row `c_i x = v_i` for
 * each earlier objective.
 *
 * The reduced costs `s` of the stage start as those of its cost. From the last earlier stage to the
 * first, the function adds `M_i` times the cost of stage `i`. The value `M_i` is the smallest that makes `s_j <= 0` at each
 * column that stage `i` banned. A column that stage `i` did not ban has the reduced cost 0 for objective `i`, so the step
 * does not change it. At the end, `s <= 0` at each column that is not artificial. Thus the sum of the costs has a feasible
 * dual at the basis.
 */
function warmDual(form: StandardForm, t: Tableau, sense: Sense, cost: readonly Rational[], earlier: readonly WarmEarlier[]): Rational[] {
  let s = reducedCosts(t, cost);
  let combined = [...cost];
  const multipliers: Rational[] = new Array<Rational>(earlier.length).fill(ZERO);
  for (let i = earlier.length - 1; i >= 0; i--) {
    const stage = earlier[i]!;
    const r = reducedCosts(t, stage.cost);
    let m = ZERO;
    for (const j of stage.banned) {
      if (sign(s[j]!) <= 0 || sign(r[j]!) >= 0) continue;
      const need = div(s[j]!, neg(r[j]!));
      if (compare(need, m) > 0) m = need;
    }
    if (sign(m) === 0) continue;
    multipliers[i] = m;
    s = s.map((v, j) => add(v, mul(m, r[j]!)));
    combined = combined.map((v, j) => add(v, mul(m, stage.cost[j]!)));
  }
  // The cost of stage i is g_i c_i, with g_i = 1 for "max" and -1 for "min". Its row c_i x = v_i takes the multiplier -g_i M_i.
  const dual = [...dualOf(form, t.basis, combined), ...multipliers.map((m, i) => (earlier[i]!.sense === "max" ? neg(m) : m))];
  return sense === "max" ? dual : dual.map(neg);
}

/**
 * This function starts a warm lexicographic solve. The first stage is the cold two-phase simplex. After an optimal stage, each
 * column with a reduced cost that is not 0 gets a ban. A banned column cannot enter in a later stage, so it stays at 0.
 *
 * Then each point of a later stage keeps each earlier optimum, because `c z = v + sum r_j z_j` at the basis. A later stage
 * does only phase 2 from the current basis. It adds no row and has no phase 1.
 *
 * @internal
 */
export function warmStages(constraints: readonly Constraint[]): WarmStages {
  let ready: { readonly form: StandardForm; readonly t: Tableau } | undefined;
  let stopped = false;
  const banned: boolean[] = [];
  const earlier: WarmEarlier[] = [];
  const stage = (sense: Sense, objective: Vector): CountedResult => {
    const n = objective.length;
    const count = { pivots: 0 };
    if (stopped) throw new Error("linear: internal error, a warm stage after a stage with no optimum");
    let current = ready;
    if (current === undefined) {
      const start = phaseOne({ sense, objective, constraints }, "bland", count);
      if (start.kind === "cycle") throw new Error("linear: internal error, the rule of Bland met a basis again");
      if (start.kind === "infeasible") {
        stopped = true;
        return { result: { status: "infeasible", ray: start.ray }, pivots: count.pivots };
      }
      current = { form: start.form, t: start.t };
      ready = current;
    }
    const { form, t } = current;
    const cost = phaseTwoCost(sense, objective, form.total);
    const phase = runPhase(t, cost, form.structural, "bland", count, banned);
    if (phase.kind === "cycle") throw new Error("linear: internal error, the rule of Bland met a basis again");
    if (phase.kind === "unbounded") {
      stopped = true;
      return { result: unboundedResult(t, n, phase.column), pivots: count.pivots };
    }
    const x = pointOf(t, n);
    const dual = warmDual(form, t, sense, cost, earlier);
    const r = reducedCosts(t, cost);
    const now: number[] = [];
    for (let j = 0; j < form.structural; j++) {
      if (banned[j] === true || sign(r[j]!) === 0) continue;
      banned[j] = true;
      now.push(j);
    }
    earlier.push({ cost, sense, banned: now });
    return { result: { status: "optimal", x, value: dot(objective, x), dual }, pivots: count.pivots };
  };
  return { stage };
}
