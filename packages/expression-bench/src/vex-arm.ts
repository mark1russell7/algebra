/**
 * One process of a run of the family `vex`: `node src/vex-arm.ts <arm> <folder> <ms> --case <name>`. It times one arm over
 * the records of one case with `timeArm` of `@mark1russell7/rigor-bench`. `vex-bench.ts` wrote the cases and the modules
 * into the folder, so each arm reads the same records.
 *
 * The process prints one JSON line for `freshRun`: the time of one call, the hash of the records and the hash of the
 * values. The runner compares the hashes of the arms, so a time of a different result is not a record.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { compileTape, rootError } from "@mark1russell7/expression";
import * as rules from "@mark1russell7/expression/bounds";
import { timeArm } from "@mark1russell7/rigor-bench";
import { createPrinter } from "@mark1russell7/text/print";
import { moduleFile } from "./source.ts";
import { armOver, type CaseFile, casesFile, type RecordModule, sumOf, valuesHash } from "./vex-arms.ts";
import type { VexArm } from "./vex.ts";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });

/** The count of the counted samples of one process. */
const SAMPLES = 9;

const [arm, folder, msText, flag, name] = process.argv.slice(2);
const targetMs = Number(msText);
if (arm === undefined || folder === undefined || !(targetMs > 0) || flag !== "--case" || name === undefined) {
  printer.error("Usage: node src/vex-arm.ts <arm> <folder> <ms> --case <name>");
  process.exit(2);
}

const file = (JSON.parse(fs.readFileSync(path.join(folder, casesFile), "utf8")) as Record<string, CaseFile>)[name];
if (file === undefined) throw new Error(`The folder has no case ${name}.`);
const load = async (of: "vex" | "shared"): Promise<RecordModule> => (await import(pathToFileURL(path.join(folder, moduleFile(name, of))).href)) as RecordModule;
const operate = armOver(arm as VexArm, await load(arm === "vex" ? "vex" : "shared"), file.document, { compileTape, rootError, rules });
const values = valuesHash(operate(file.records));
const time = timeArm(() => sumOf(operate(file.records)), { samples: SAMPLES, targetMs });
printer.line(JSON.stringify({ ms: time.ms, hash: values, warm: time.warm, values, records: valuesHash(file.records.flatMap((r) => file.variables.map((field) => r[field] as number))), calls: time.calls }));
