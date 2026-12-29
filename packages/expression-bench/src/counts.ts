/**
 * The counts of the work of one formula of the family `vex`, for one record: in the module of Vex, and in the tape. A
 * count comes from the source of the module and from the code of the tape. Thus it is the same on each computer, and a
 * test holds it. A time comes only from a run in CI.
 *
 * @packageDocumentation
 */
import { type Expression, TAPE_OPS, tapeProgram } from "@mark1russell7/expression";
import type { VexCase } from "./vex.ts";
import { vexModule } from "./vex.ts";

/** The work of one record of a formula. */
export interface WorkCounts {
  readonly vex: {
    /** The float operations. Vex computes a part again at each of its occurrences. */
    readonly operations: number;
    /** The checks that a result is finite. */
    readonly finiteChecks: number;
    /** The reads of a field of the record in the formula, after the check of the schema. */
    readonly fieldReads: number;
  };
  /** The tape with no shared part, where a variable is an instruction. It is the tape before the second step of A10. */
  readonly tree: { readonly instructions: number };
  readonly tape: {
    /** The copies of a variable into its register. The form over columns has none. */
    readonly loads: number;
    /** The float operations. Each one is one instruction. */
    readonly instructions: number;
  };
}

/** This function gives the parts of a node. The formulas of Vex have only these kinds. */
function partsOf(e: Expression): readonly Expression[] {
  switch (e.type) {
    case "num":
    case "var":
      return [];
    case "neg":
      return [e.value];
    case "pow":
      return [e.value.base];
    case "root":
      return [e.value.radicand];
    default:
      return e.value;
  }
}

/** This function counts the float operations of a document with no shared part. A list of `n` parts has `n - 1` operations. */
function operationsOf(e: Expression): number {
  const parts = partsOf(e);
  return parts.reduce((sum, part) => sum + operationsOf(part), Math.min(parts.length, Math.max(1, parts.length - 1)));
}

const countOf = (text: string, part: string): number => text.split(part).length - 1;

/**
 * This function counts the work of one record of a case.
 *
 * @param c - The case.
 * @returns The counts of the module of Vex and of the tape.
 */
export function workOf(c: VexCase): WorkCounts {
  const formula = vexModule(c).split("\n").filter((line) => line.trimStart().startsWith("out[o] = k_number("));
  if (formula.length !== 1) throw new Error(`The module of Vex for ${c.name} has ${formula.length} lines with the formula, not 1.`);
  const line = formula[0] as string;
  const made = tapeProgram(c.document);
  if (!made.ok) throw new Error(`The document of ${c.name} has no tape: ${made.error.reason}`);
  const { loads, code } = made.value.tape;
  // Vex gives each float operation to one check, and a check has no other use in a formula of numbers.
  const checks = countOf(line, "k_number(");
  const operations = operationsOf(c.document);
  if (checks !== operations) throw new Error(`The module of Vex for ${c.name} has ${checks} checks and ${operations} operations.`);
  return {
    vex: { operations, finiteChecks: checks, fieldReads: countOf(line, "R[o][") },
    tree: { instructions: operations + c.variables.length },
    tape: { loads: loads.length / 2, instructions: code.length / TAPE_OPS.WIDTH },
  };
}
