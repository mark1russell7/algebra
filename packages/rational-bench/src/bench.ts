/**
 * The bench of the time claim of A2: `node src/bench.ts --out <folder> [--rounds 31] [--ms 10] [--cases a,b]`. For each
 * case, it starts a fresh process with the pair `ab` and a fresh process with the A/A pair `aa`. It writes the raw
 * records to `records-ab.jsonl` and `records-aa.jsonl`, the facts of each process to `meta.jsonl`, and the report to
 * `report.json` and `report.md`. The workflow `bench.yml` starts it in CI. Do not start a full run on the local machine.
 *
 * The start of a fresh process for each case and pair is a gap of `@mark1russell7/rigor-bench` 0.1.1: rigor has no
 * runner of processes yet. This loop stays here until rigor has one. Then use the runner of rigor.
 *
 * @packageDocumentation
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gateLine, gateRecord, gateRunPlace, jobModels, type PairedTime, writeGateLine, writeGateRecord } from "@mark1russell7/rigor-bench";
import { benchEnv } from "@mark1russell7/rigor-bench/fresh";
import * as fresh from "@mark1russell7/rational";
import { casesFor } from "./cases.ts";
import { checkReads, markdown, report } from "./report.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });
/** The progress lines go to stderr, so that stdout has only the result. */
const note = createPrinter({ out: process.stderr });

const USAGE = "Usage: node src/bench.ts --out <folder> [--rounds 31] [--ms 10] [--cases <name,name>]";
const args = process.argv.slice(2);
const option = (key: string, fallback?: string): string | undefined => {
  const i = args.indexOf(key);
  return i === -1 ? fallback : args[i + 1];
};
const out = option("--out");
const rounds = option("--rounds", "31")!;
const ms = option("--ms", "10")!;
const names = option("--cases")?.split(",") ?? casesFor(fresh).map((c) => c.name);
if (out === undefined) {
  printer.error(USAGE);
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

const child = path.join(path.dirname(fileURLToPath(import.meta.url)), "child.ts");
const records: Record<"ab" | "aa", PairedTime[]> = { ab: [], aa: [] };
const meta: unknown[] = [];
for (const [index, name] of names.entries()) {
  for (const pair of ["ab", "aa"] as const) {
    const result = spawnSync(process.execPath, [child, name, pair, rounds, String(index), ms], { encoding: "utf8" });
    if (result.status !== 0) throw new Error(`the process of ${name} ${pair} failed: ${result.stderr}`);
    for (const line of result.stdout.trim().split("\n")) {
      const value = JSON.parse(line) as PairedTime | { meta: unknown };
      if ("meta" in value) meta.push(value.meta);
      else records[pair].push(value);
    }
    note.line(`${name} ${pair}: done`);
  }
}

const jsonl = (rows: readonly unknown[]): string => rows.map((row) => JSON.stringify(row)).join("\n") + "\n";
fs.writeFileSync(path.join(out, "records-ab.jsonl"), jsonl(records.ab));
fs.writeFileSync(path.join(out, "records-aa.jsonl"), jsonl(records.aa));
fs.writeFileSync(path.join(out, "meta.jsonl"), jsonl(meta));
const result = report(records.ab, records.aa);
fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(result, null, 2) + "\n");
fs.writeFileSync(path.join(out, "report.md"), markdown(result));
printer.line(markdown(result));
// A no-read is not a pass: the check of the run shows each case beyond the limit and each case that cannot decide.
const reads = checkReads(result);
writeGateLine(gateLine(reads, { title: "bench (A2)", models: jobModels([benchEnv()]) }));
// With the variable GATE_RECORD_DIR, the reads also go to a record file. A reader outside the job gets the ratios from it.
writeGateRecord(gateRecord({ gate: "bench-rational", title: "bench (A2)", at: new Date(), ...gateRunPlace(process.env), cases: reads }));
