/**
 * One job of the bench of `convolve`: `node src/bench.ts --out <folder> [--job 0] [--rounds 7] [--cases <id,id>]`. It
 * uses `freshRun` of `@mark1russell7/rigor-bench/fresh`. The base arm is the method `schoolbook`, the candidate arm is
 * the method `kronecker`, and the A/A pair has `schoolbook` in its two arms. Each arm of each case and round is a fresh
 * child process.
 *
 * The job writes its records to `records-<job>.json`. The workflow `bench-integer.yml` starts 5 jobs in
 * CI, and `verdict.ts` reads their records. Do not start a full run on the local machine.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { freshRun } from "@mark1russell7/rigor-bench/fresh";
import { allCases, caseId } from "./cases.ts";
import type { JobFile } from "./report.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });

const USAGE = "Usage: node src/bench.ts --out <folder> [--job 0] [--rounds 7] [--cases <id,id>]";
const args = process.argv.slice(2);
const option = (key: string): string | undefined => {
  const i = args.indexOf(key);
  return i === -1 ? undefined : args[i + 1];
};
const out = option("--out");
const job = Number(option("--job") ?? "0");
const rounds = Number(option("--rounds") ?? "7");
const cases = option("--cases")?.split(",") ?? allCases().map(caseId);
if (out === undefined || !Number.isSafeInteger(job) || job < 0 || !Number.isSafeInteger(rounds) || rounds < 1) {
  printer.error(USAGE);
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

const arm = path.join(path.dirname(fileURLToPath(import.meta.url)), "arm.ts");
const run = await freshRun({
  base: { id: "schoolbook", command: [process.execPath, arm, "schoolbook"] },
  candidates: [{ id: "kronecker", command: [process.execPath, arm, "kronecker"] }],
  cases,
  rounds,
  roundOffset: job * rounds,
  firstCase: job,
  job: String(job),
  warmUp: 1,
  timeoutMs: 120_000,
});
const file: JobFile = {
  job: String(job),
  env: run.env,
  candidate: run.pairs["kronecker"] ?? [],
  aa: run.pairs["schoolbook~aa"] ?? [],
  skipped: run.skipped,
};
fs.writeFileSync(path.join(out, `records-${job}.json`), JSON.stringify(file) + "\n");
printer.line(`job ${job}: ${file.candidate.length} records of the pair, ${file.aa.length} A/A records, ${run.skipped.length} skips`);
