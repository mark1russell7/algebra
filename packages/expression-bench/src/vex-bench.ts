/**
 * The run of the family `vex`, the bench of A10: the compiler of Vex against the shared evaluator, with the bound off and
 * on. `bench.ts --families vex` starts it. `freshRun` of `@mark1russell7/rigor-bench` starts each arm of each case and
 * round in a fresh process, and it turns the order of the arms.
 *
 * The run writes `vex-cases.json` and the modules of the arms, `records-<pair>.jsonl`, `meta.jsonl`, `report.json` and
 * `report.md`. `meta.jsonl` has one line for the run, and then one line for each process, with its warm-up and its hashes.
 *
 * The run writes the records before it compares the hashes. A run with a fault thus keeps its times and the proof of the
 * fault, and it has no report.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { GateRecordCase, PairedTime } from "@mark1russell7/rigor-bench";
import { type FreshRun, freshRun } from "@mark1russell7/rigor-bench/fresh";
import { type WorkCounts, workOf } from "./counts.ts";
import { limitReads, markdown, type Report, report, type Speed, speed, speedMarkdown, speedReads, VEX_LIMIT } from "./report.ts";
import { moduleFile, recordModule } from "./source.ts";
import { type CaseFile, type CaseHashes, casesFile, sameHashes } from "./vex-arms.ts";
import { FORMULAS, PLAIN_PAIRS, recordsOf, VEX_PAIRS, type VexCase, vexCase, vexModule, type VexPair } from "./vex.ts";

/** The options of a run of the family `vex`. */
export interface VexBenchOptions {
  /** The folder of the results. */
  readonly out: string;
  readonly rounds: number;
  /** The least time of one sample, in milliseconds. */
  readonly ms: number;
  readonly seeds: readonly number[];
  readonly pairs: readonly VexPair[];
  /** The names of the cases of a small run. The default is each seed. */
  readonly cases?: readonly string[];
  /** This function gets a line of the progress. */
  readonly note: (line: string) => void;
  /** This function gets the report. */
  readonly print: (text: string) => void;
}

/** The report of a run: the verdict of each pair, and the facts of each case. */
export interface VexReport {
  readonly pairs: Readonly<Partial<Record<VexPair, Report | Speed>>>;
  readonly cases: Readonly<Record<string, CaseHashes & { readonly formula: string; readonly counts: WorkCounts }>>;
}

/** This function writes the cases and the modules of the arms into the folder of a run. */
export function writeCases(out: string, cases: readonly VexCase[]): void {
  const files = Object.fromEntries(cases.map((c): [string, CaseFile] => [c.name, { document: c.document, variables: c.variables, records: recordsOf(c) }]));
  fs.writeFileSync(path.join(out, casesFile), JSON.stringify(files) + "\n");
  for (const c of cases) {
    fs.writeFileSync(path.join(out, moduleFile(c.name, "vex")), vexModule(c));
    fs.writeFileSync(path.join(out, moduleFile(c.name, "shared")), recordModule(c));
  }
}

/** This function gives the table of the counts. A count is for one record, and a run does not change it. */
export function countsMarkdown(rows: readonly { readonly formula: string; readonly counts: WorkCounts }[]): string {
  return [
    "| Formula | Vex: operations | Vex: finite checks | Vex: field reads | Tape before: instructions | Tape: loads | Tape: instructions |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map(({ formula, counts: { vex, tree, tape } }) => `| ${formula} | ${vex.operations} | ${vex.finiteChecks} | ${vex.fieldReads} | ${tree.instructions} | ${tape.loads} | ${tape.instructions} |`),
    "",
  ].join("\n");
}

const jsonl = (rows: readonly unknown[]): string => rows.map((row) => JSON.stringify(row)).join("\n") + "\n";

/** The parts of a fresh run that the report reads. */
export interface RunParts {
  /** The records of the A/A pair of Vex. */
  readonly aa: readonly PairedTime[];
  readonly pairs: Readonly<Partial<Record<VexPair, readonly PairedTime[]>>>;
  readonly hashes: Readonly<Record<string, CaseHashes>>;
}

/**
 * This function writes the raw records of a run, and then it examines them.
 *
 * @param out - The folder of the results.
 * @param run - The result of `freshRun`.
 * @param asked - The cases and the pairs of the run, and the facts for the first line of `meta.jsonl`.
 * @returns The records of each pair and the hashes of each case. A pair with no record, a case with no process, and a hash
 * that is different throw an `Error` that names it. The files are there in each case.
 */
export function keepRun(out: string, run: Pick<FreshRun, "env" | "pairs" | "children">, asked: { readonly cases: readonly string[]; readonly pairs: readonly VexPair[]; readonly rounds: number; readonly ms: number }): RunParts {
  const { cases, pairs, rounds, ms } = asked;
  const children = run.children ?? [];
  const ids: readonly (readonly [string, string])[] = [["aa", "vex~aa"], ...pairs.map((pair) => [pair, pair] as const)];
  fs.writeFileSync(path.join(out, "meta.jsonl"), jsonl([{ env: run.env, rounds, ms, processes: children.length }, ...children]));
  for (const [name, id] of ids) fs.writeFileSync(path.join(out, `records-${name}.jsonl`), jsonl(run.pairs[id] ?? []));
  for (const [name, id] of ids) if ((run.pairs[id] ?? []).length === 0) throw new Error(`The run gave no record for the pair ${name}.`);
  const hashes = sameHashes(children);
  for (const name of cases) if (!Object.hasOwn(hashes, name)) throw new Error(`The run gave no process for the case ${name}.`);
  return { aa: run.pairs["vex~aa"] ?? [], pairs: Object.fromEntries(pairs.map((pair) => [pair, run.pairs[pair] ?? []])), hashes };
}

/**
 * This function does a run of the family `vex`.
 *
 * @param options - The folder, the rounds, the seeds and the pairs.
 * @returns The reads of the run for the check line. A pair with the bound off has one read for each case with the limit.
 */
export async function vexBench({ out, rounds, ms, seeds, pairs, cases: only, note, print }: VexBenchOptions): Promise<GateRecordCase[]> {
  const all = seeds.map(vexCase);
  for (const name of only ?? []) if (!all.some((c) => c.name === name)) throw new Error(`The seeds of the run give no case ${name}.`);
  const cases = all.filter((c) => only === undefined || only.includes(c.name));
  if (cases.length === 0 || pairs.length === 0) throw new Error("The run has no case or no pair.");
  writeCases(out, cases);
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "vex-arm.ts");
  const command = (arm: string): string[] => [process.execPath, script, arm, path.resolve(out), String(ms)];
  note(`${cases.length} cases, ${pairs.length + 2} arms and ${rounds} rounds: ${cases.length * (pairs.length + 2) * rounds} processes`);
  const run: FreshRun = await freshRun({
    base: { id: "vex", command: command("vex") },
    candidates: pairs.map((pair) => ({ id: pair, command: command(VEX_PAIRS[pair]) })),
    cases: cases.map((c) => c.name),
    rounds,
    order: "arms",
    firstCase: 0,
    warmUp: 1,
    timeoutMs: 120_000,
  });
  const { aa, pairs: recordsOfPair, hashes } = keepRun(out, run, { cases: cases.map((c) => c.name), pairs, rounds, ms });

  const facts = Object.fromEntries(cases.map((c) => [c.name, { formula: (FORMULAS[(c.seed - 1) % FORMULAS.length] as (typeof FORMULAS)[number]).name, ...(hashes[c.name] as CaseHashes), counts: workOf(c) }]));
  const verdicts: Partial<Record<VexPair, Report | Speed>> = {};
  const reads: GateRecordCase[] = [];
  const parts: string[] = [];
  for (const pair of pairs) {
    const records = recordsOfPair[pair] as readonly PairedTime[];
    const title = `The pair ${pair}. A ratio is the time of ${VEX_PAIRS[pair]} over the time of vex.`;
    if (PLAIN_PAIRS.includes(pair)) {
      const r = report(records, aa, VEX_LIMIT);
      verdicts[pair] = r;
      reads.push(...limitReads(pair, r));
      parts.push(markdown(r, `${title} The bound is off, and the limit is ${VEX_LIMIT} for each case.`));
    } else {
      // With the bound on, A10 has no limit: the read is the ratio.
      const s = speed(records, aa);
      verdicts[pair] = s;
      reads.push(...speedReads(pair, s));
      parts.push(speedMarkdown(s, `${title} The bound is on, so there is no limit`));
    }
  }
  parts.push("The counts of one record. They are the same on each computer.\n", countsMarkdown(Object.values(facts)));
  parts.push("| Case | Formula | Hash of the records | Hash of the values |", "| --- | --- | --- | --- |", ...Object.entries(facts).map(([name, f]) => `| ${name} | ${f.formula} | ${f.records} | ${f.values} |`), "");
  const result: VexReport = { pairs: verdicts, cases: facts };
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(result, null, 2) + "\n");
  fs.writeFileSync(path.join(out, "report.md"), parts.join("\n"));
  print(parts.join("\n"));
  return reads;
}
