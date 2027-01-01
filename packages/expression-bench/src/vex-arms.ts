/**
 * The arms of the family `vex`, with no process and no time. Each arm takes the records of a case and gives one result for
 * each record. A test compares the arms, and `vex-arm.ts` times one of them.
 *
 * @packageDocumentation
 */
import type { compileTape, Expression, rootError } from "@mark1russell7/expression";
import type * as boundRules from "@mark1russell7/expression/bounds";
import { sha256Hex } from "@mark1russell7/rigor-generators";
import type { NumberRecord, OverRecords, RecordResult, VexArm } from "./vex.ts";

/** The name of the file with the cases of a run. */
export const casesFile = "vex-cases.json";

/** One case in the file of a run: the document, the fields and the records that each arm reads. */
export interface CaseFile {
  readonly document: Expression;
  readonly variables: readonly string[];
  readonly records: readonly NumberRecord[];
}

/** The exports of the module of Vex (`run`) and of `recordModule` (the others). */
export interface RecordModule {
  readonly run: (records: unknown, vars: unknown) => readonly RecordResult[];
  readonly written: OverRecords;
  readonly emitted: OverRecords;
  readonly emittedBoundOf: (rules: typeof boundRules) => OverRecords;
  readonly boundOf: (root: typeof rootError) => OverRecords;
  readonly eachRecord: (evaluate: (values: Float64Array) => RecordResult) => OverRecords;
  readonly overColumns: (evaluateColumns: (columns: readonly Float64Array[], out: Float64Array) => Float64Array) => OverRecords;
}

/** The functions of the library that the arms use. */
export interface Library {
  readonly compileTape: typeof compileTape;
  readonly rootError: typeof rootError;
  /** The entry `/bounds`, for the code that `emitTape` prints with the bound on. */
  readonly rules: typeof boundRules;
}

/**
 * This function gives an arm over records.
 *
 * @param arm - The name of the arm.
 * @param module - The module of Vex for the arm `vex`, and the module of `recordModule` for each other arm.
 * @param document - The document of the case.
 * @param library - The functions of the library.
 * @returns The arm.
 */
export function armOver(arm: VexArm, module: RecordModule, document: Expression, library: Library): OverRecords {
  switch (arm) {
    case "vex":
      return (records) => module.run(records, {});
    case "written":
      return module.written;
    case "emitted":
      return module.emitted;
    case "emittedBound":
      return module.emittedBoundOf(library.rules);
    case "bound":
      return module.boundOf(library.rootError);
    case "tape": {
      const made = library.compileTape(document);
      if (!made.ok) throw new Error(`The document does not compile: ${made.error.reason}`);
      return module.eachRecord(made.value.evaluate);
    }
    case "plain":
    case "columns": {
      const made = library.compileTape(document, { bounds: false });
      if (!made.ok) throw new Error(`The document does not compile: ${made.error.reason}`);
      return arm === "plain" ? module.eachRecord(made.value.evaluate) : module.overColumns(made.value.evaluateColumns);
    }
    default:
      throw new RangeError(`The family vex has no arm ${String(arm)}.`);
  }
}

const valueOf = (r: RecordResult): number => (typeof r === "number" ? r : r.value);

/** This function gives the sum of the values of the results. Each result is thus necessary, so the engine cannot remove it. */
export function sumOf(results: readonly RecordResult[]): number {
  let sum = 0;
  for (const r of results) sum += valueOf(r);
  return sum;
}

/**
 * This function gives the hash of the values of the results, from the bits of each float. Two lists have one hash only when
 * each value is the same float. A value that is not a finite number throws, because Vex gives an error value for it.
 *
 * @param results - The results of an arm.
 * @returns The first 16 characters of the SHA-256 hash.
 */
export function valuesHash(results: readonly RecordResult[]): string {
  const values = Float64Array.from(results, valueOf);
  const bad = values.findIndex((v) => !Number.isFinite(v));
  if (bad >= 0) throw new RangeError(`The result ${bad} is not a finite number.`);
  return sha256Hex(new Uint8Array(values.buffer)).slice(0, 16);
}

/** The hashes of one case that each process of the run gave. */
export interface CaseHashes {
  readonly records: string;
  readonly values: string;
}

/** The part of a process that `sameHashes` reads. */
export interface HashedChild {
  readonly arm: string;
  readonly case: string;
  readonly fields?: { readonly extra?: Readonly<Record<string, unknown>> };
}

/**
 * This function examines that each process of a case read the same records and gave the same values.
 *
 * @param children - The processes of a run.
 * @returns The hashes of each case. A process with a different hash or with no hash throws an `Error` that names it.
 */
export function sameHashes(children: readonly HashedChild[]): Record<string, CaseHashes> {
  const byCase = new Map<string, CaseHashes>();
  for (const child of children) {
    const { records, values } = child.fields?.extra ?? {};
    if (typeof records !== "string" || typeof values !== "string") throw new Error(`The arm ${child.arm} gave no hash for ${child.case}.`);
    const first = byCase.get(child.case) ?? { records, values };
    if (first.records !== records) throw new Error(`The arm ${child.arm} read other records of ${child.case}.`);
    if (first.values !== values) throw new Error(`The arm ${child.arm} gave other values for ${child.case}.`);
    byCase.set(child.case, first);
  }
  return Object.fromEntries(byCase);
}
