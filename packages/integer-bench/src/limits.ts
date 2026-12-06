/**
 * The A/A limits of the bench of `convolve`: `node src/limits.ts --out <file> [--rounds 11] <folder>...`. The name of
 * each folder is the id of its run, and the folder holds the files `records-<job>.json` of that run. The command writes
 * the file `aa-limits.json` of `aaLimitsFile`. Commit the file in a pull request, and the next run gives the verdict.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import { aaLimitsFile, type BenchRun, type JobFile } from "./report.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });

const args = process.argv.slice(2);
const value = (flag: string): string | undefined => {
  const i = args.indexOf(flag);
  return i === -1 ? undefined : args[i + 1];
};
const out = value("--out");
const rounds = Number(value("--rounds") ?? "11");
const folders = args.filter((arg, i) => !arg.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (out === undefined || folders.length === 0 || !Number.isInteger(rounds) || rounds < 1) {
  printer.error("Usage: node src/limits.ts --out <file> [--rounds 11] <folder>...");
  process.exit(2);
}

const runs = folders.map((folder): BenchRun => {
  const names = fs.readdirSync(folder).filter((name) => /^records-\d+\.json$/.test(name)).sort();
  const jobs = names.map((name) => JSON.parse(fs.readFileSync(path.join(folder, name), "utf8")) as JobFile);
  return { run: path.basename(path.resolve(folder)), jobs };
});
const file = aaLimitsFile(runs, rounds);
fs.writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`);
const f = file.limits.fallback;
printer.line(`The noise cap is ${f.noiseCap.limit} and the margin is ${f.margin.limit}, from ${f.jobs.length} jobs.`);
printer.line(`The robust z dropped ${f.dropped.length === 0 ? "no job" : f.dropped.map((d) => d.job).join(", ")}.`);
