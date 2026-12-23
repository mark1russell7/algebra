/**
 * The cases of the bench of A3. Each case is one case of the corpus of A12: one document and its 64 points. A use of a
 * case gives the sum of the float values at its points.
 *
 * @packageDocumentation
 */
import { corpusCase, FAMILIES } from "@algebra/expression-corpus";
import type { CorpusCase, Family } from "@algebra/expression-corpus";
import { compileClosures, compileFloat, compileTape } from "@mark1russell7/expression";
import { median } from "@mark1russell7/rigor-statistics";
import { type OverRecords, recordsOf, type VexCase, vexCase } from "./vex.ts";

/** A function of the values of the variables. It gives the float value of a document. */
export type Evaluate = (values: Float64Array) => number;

/**
 * An arm: a written function, with a bound or without one, or an evaluator of the library. The arm `plain` is the tape
 * with no bound, and the arm `vex` is the module of Vex. The arms `plain` and `vex` operate only on the family `vex`.
 */
export type ArmKind = "written" | "bound" | "float" | "closures" | "tape" | "plain" | "vex";

/** A family of the bench: a family of the corpus of A12, or the formulas of Vex. */
export type BenchFamily = Family | "vex";

/** The families of the bench. The family `vex` is last, and a run has it only by name. */
export const BENCH_FAMILIES: readonly BenchFamily[] = [...FAMILIES, "vex"];

/** A case of a document: a case of the corpus, or a formula of Vex. */
export type BenchCase = CorpusCase | VexCase;

/**
 * The pairs of the bench: arm `a`, then arm `b`. A ratio is the time of `b` over the time of `a`. The pair `aa` has the
 * same function in the two arms. It gives the A/A band of each other pair.
 */
export const PAIRS: Readonly<Record<PairName, readonly [ArmKind, ArmKind]>> = {
  ab: ["written", "float"],
  aa: ["written", "written"],
  at: ["written", "tape"],
  ft: ["closures", "tape"],
  wf: ["bound", "float"],
  wt: ["bound", "tape"],
  vw: ["vex", "written"],
  vp: ["vex", "plain"],
  vb: ["vex", "bound"],
  vt: ["vex", "tape"],
};

/** The name of a pair. */
export type PairName = "ab" | "aa" | "at" | "ft" | "wf" | "wt" | "vw" | "vp" | "vb" | "vt";

/** One case of the bench. */
export interface Case {
  /** The name of the case, `<family>/s<seed>`. */
  readonly name: string;
  readonly family: BenchFamily;
  /** This function gives the sum of the values at the points of the case. */
  readonly run: () => number;
}

/** This function gives the family of a case name. */
export function familyOf(name: string): BenchFamily {
  const family = name.split("/")[0] as BenchFamily;
  if (!BENCH_FAMILIES.includes(family)) throw new RangeError(`The case ${name} has no family of the bench.`);
  return family;
}

/** This function gives the case of a case name `<family>/s<seed>`. */
export function benchCaseOf(name: string): BenchCase {
  const seed = Number(name.split("/")[1]?.slice(1));
  if (!Number.isSafeInteger(seed)) throw new RangeError(`The case ${name} has no seed.`);
  const family = familyOf(name);
  return family === "vex" ? vexCase(seed) : corpusCase(family, seed);
}

/**
 * This function gives the arm `b` of a case: `compileFloat`, which gives the value and the bound of its error. The arm
 * uses only the value.
 *
 * @param c - The case.
 * @returns The function of the values of the variables.
 */
export function compiled(c: BenchCase): Evaluate {
  const made = compileFloat(c.document);
  if (!made.ok) throw new Error(`The case ${c.name} does not compile: ${made.error.reason}`);
  const f = made.value;
  return (values) => f.evaluate(values).value;
}

/**
 * This function gives the arm of the closures: `compileClosures`, which gives the value and the bound of its error. The
 * arm uses only the value.
 *
 * @param c - The case.
 * @returns The function of the values of the variables.
 */
export function closed(c: BenchCase): Evaluate {
  const made = compileClosures(c.document);
  if (!made.ok) throw new Error(`The case ${c.name} does not compile: ${made.error.reason}`);
  const f = made.value;
  return (values) => f.evaluate(values).value;
}

/** The count of the compiles of each form that `compileTimes` times. */
export const COMPILE_ROUNDS = 21;

/** The median time of one compile of each form, in milliseconds. */
export interface CompileTimes {
  readonly closures: number;
  readonly tape: number;
}

/**
 * This function times the compile of a case in each form. The two forms take turns, so a drift of the machine affects
 * the two. The child calls it after the timed rounds, so the compiles do not change the time of a call.
 *
 * @param c - The case.
 * @param rounds - The count of the compiles of each form.
 * @returns The median time of each form.
 */
export function compileTimes(c: BenchCase, rounds: number = COMPILE_ROUNDS): CompileTimes {
  const once = (compile: typeof compileTape): number => {
    const start = performance.now();
    const made = compile(c.document);
    const end = performance.now();
    if (!made.ok) throw new Error(`The case ${c.name} does not compile: ${made.error.reason}`);
    return end - start;
  };
  const closures: number[] = [];
  const tape: number[] = [];
  for (let i = 0; i < rounds; i++) {
    if (i % 2 === 0) {
      closures.push(once(compileClosures));
      tape.push(once(compileTape));
    } else {
      tape.push(once(compileTape));
      closures.push(once(compileClosures));
    }
  }
  return { closures: median(closures), tape: median(tape) };
}

/**
 * This function gives the arm of the tape: `compileTape`, which gives the value and the bound of its error. The arm
 * uses only the value.
 *
 * @param c - The case.
 * @returns The function of the values of the variables.
 */
export function taped(c: BenchCase): Evaluate {
  const made = compileTape(c.document);
  if (!made.ok) throw new Error(`The case ${c.name} does not compile: ${made.error.reason}`);
  const f = made.value;
  return (values) => f.evaluate(values).value;
}

/**
 * This function gives a case of the bench for one arm. Each arm uses it in its own instance of this module. Thus the
 * loops of the two arms do not share the type feedback of the engine.
 *
 * @param c - The case.
 * @param evaluate - The function of the arm.
 * @returns The case.
 */
export function caseOf(c: BenchCase, evaluate: Evaluate): Case {
  const points = c.points.map((p) => Float64Array.from(p));
  return {
    name: c.name,
    family: c.family,
    run: () => {
      let sum = 0;
      for (const p of points) sum += evaluate(p);
      return sum;
    },
  };
}

/**
 * This function gives a case of the family `vex` for one arm. A use of the case operates the arm over all the records,
 * and gives the sum of the values.
 *
 * @param c - The case.
 * @param operate - The arm over the records.
 * @returns The case.
 */
export function recordCaseOf(c: VexCase, operate: OverRecords): Case {
  const records = recordsOf(c);
  return {
    name: c.name,
    family: c.family,
    run: () => {
      let sum = 0;
      for (const result of operate(records)) sum += typeof result === "number" ? result : result.value;
      return sum;
    },
  };
}
