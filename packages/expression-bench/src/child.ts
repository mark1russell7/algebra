/**
 * One process of the bench: `node src/child.ts <case> <pair> <rounds> <offset> <ms> <written>`. It times one case with
 * one pair with `timeRounds` of `@mark1russell7/rigor-bench`, and writes each `PairedTime` record on a line of the
 * standard output. The last line is the facts of the process, as JSON with the key `meta`.
 *
 * The last line of the pair `ft` also has the median time of a compile of each form.
 *
 * The pair `ab` has the written function in arm `a` and `compileFloat` in arm `b`. The pair `aa` has the written
 * function in the two arms: it is the A/A pair. Each arm gets its own instance of the module of the written functions
 * and of the module of the cases. `<written>` is the path of the module that `bench.ts` wrote. A case of the family
 * `vex` imports its two modules from the same folder.
 *
 * @packageDocumentation
 */
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { nodeCount } from "@algebra/expression-corpus";
import { type Arm, timeRounds } from "@mark1russell7/rigor-bench";
import { compileClosures, compileFloat, compileTape, rootError } from "@mark1russell7/expression";
import { type ArmKind, type BenchCase, benchCaseOf, type Case, closed, compiled, compileTimes, type Evaluate, PAIRS, taped } from "./cases.ts";
import { moduleFile } from "./source.ts";
import { type OverRecords, overRecords, plainTape, recordsOf, type VexCase } from "./vex.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });

const [name, pair, roundsText, offsetText, msText, writtenPath] = process.argv.slice(2);
const rounds = Number(roundsText);
const offset = Number(offsetText);
const targetMs = Number(msText);
if (name === undefined || pair === undefined || !(pair in PAIRS) || !(rounds > 0) || !Number.isSafeInteger(offset) || !(targetMs > 0) || writtenPath === undefined) {
  printer.error(`Usage: node src/child.ts <case> <${Object.keys(PAIRS).join(" | ")}> <rounds> <offset> <ms> <written>`);
  process.exit(2);
}

const c = benchCaseOf(name);
type Bound = (values: Float64Array) => { value: number };
type Written = { written: Record<string, Evaluate>; boundedOf: (root: typeof rootError) => Record<string, Bound> };
type Cases = { caseOf: (c: BenchCase, f: Evaluate) => Case; recordCaseOf: (c: VexCase, f: OverRecords) => Case };
type RecordModule = { run: (records: unknown, vars: unknown) => ReturnType<OverRecords>; written: OverRecords; boundOf: (root: typeof rootError) => OverRecords };
// The query gives a new instance of each module, with its own functions.
const moduleOf = async (arm: Arm): Promise<Written> => (await import(`${pathToFileURL(writtenPath).href}?arm=${arm}`)) as Written;
const armOf = async (kind: ArmKind, arm: Arm): Promise<Evaluate> => {
  if (kind === "float") return compiled(c);
  if (kind === "closures") return closed(c);
  if (kind === "tape") return taped(c);
  if (kind === "plain" || kind === "vex") throw new Error(`The arm ${kind} operates only on the family vex, not on ${name}.`);
  const module = await moduleOf(arm);
  const f = kind === "written" ? module.written[name] : module.boundedOf(rootError)[name];
  if (f === undefined) throw new Error(`The written module has no function for ${name}.`);
  if (kind === "written") return f as Evaluate;
  return (values) => (f as Bound)(values).value;
};
const casesOf = async (arm: Arm): Promise<Cases> => (await import(`./cases.ts?arm=${arm}`)) as Cases;

/** This function gives an arm of the family `vex`: a printed module, or a function of the library over the records. */
const recordArmOf = async (kind: ArmKind, arm: Arm, v: VexCase): Promise<OverRecords> => {
  if (kind === "plain") return overRecords(plainTape(v.document), v.variables);
  if (kind === "vex" || kind === "written" || kind === "bound") {
    const file = path.join(path.dirname(writtenPath), moduleFile(v.name, kind === "vex" ? "vex" : "shared"));
    const module = (await import(`${pathToFileURL(file).href}?arm=${arm}`)) as RecordModule;
    return kind === "vex" ? (records) => module.run(records, {}) : kind === "written" ? module.written : module.boundOf(rootError);
  }
  const made = { float: compileFloat, closures: compileClosures, tape: compileTape }[kind](v.document);
  if (!made.ok) throw new Error(`The case ${name} does not compile: ${made.error.reason}`);
  return overRecords((values) => made.value.evaluate(values), v.variables);
};

/** This function gives the two arms of a case, after it examines that they give the same value at each point. */
const armsOf = async (kindA: ArmKind, kindB: ArmKind): Promise<Record<Arm, Case>> => {
  const differ = (at: readonly number[]): Error => new Error(`The two arms of ${name} give different values at ${at.join(", ")}.`);
  if (c.family === "vex") {
    const a = await recordArmOf(kindA, "a", c);
    const b = await recordArmOf(kindB, "b", c);
    const values = [a, b].map((f) => f(recordsOf(c)).map((r) => (typeof r === "number" ? r : r.value)));
    for (const [i, p] of c.points.entries()) if (!Number.isFinite(values[0]?.[i]) || !Object.is(values[0]?.[i], values[1]?.[i])) throw differ(p);
    return { a: (await casesOf("a")).recordCaseOf(c, a), b: (await casesOf("b")).recordCaseOf(c, b) };
  }
  const a = await armOf(kindA, "a");
  const b = await armOf(kindB, "b");
  for (const p of c.points) {
    const values = Float64Array.from(p);
    if (!Object.is(a(values), b(values))) throw differ(p);
  }
  return { a: (await casesOf("a")).caseOf(c, a), b: (await casesOf("b")).caseOf(c, b) };
};
const arms = await armsOf(...PAIRS[pair as keyof typeof PAIRS]);

const result = timeRounds({ a: arms.a.run, b: arms.b.run }, { case: name, rounds, offset, targetMs });
for (const record of result.records) printer.line(JSON.stringify(record));
const cpu = os.cpus()[0]?.model.trim() ?? "unknown";
const facts = { case: name, pair, rounds, offset, count: result.count, targetMs, nodes: nodeCount(c.document), points: c.points.length, cpu, node: process.version, sink: result.sink, ...(pair === "ft" ? { compile: compileTimes(c) } : {}) };
printer.line(JSON.stringify({ meta: facts }));
