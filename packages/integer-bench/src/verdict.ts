/**
 * The verdict of the bench of `convolve`: `node src/verdict.ts --out <folder> <folder of records>`. It reads each file
 * `records-<job>.json` of the folder, and gives the report of `report.ts` for the value of `CONVOLVE_LIMIT` of
 * `@mark1russell7/integer`. The noise cap comes from the file `aa-limits.json` of the package. It writes `report.json`
 * and `report.md`, and the check line of `gateLine`. A block or a no-read gives the exit code 1.
 *
 * @packageDocumentation
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONVOLVE_LIMIT } from "@mark1russell7/integer";
import { gateLine, gateRecord, gateRunPlace, jobModels, writeGateLine, writeGateRecord } from "@mark1russell7/rigor-bench";
import { type AaLimitsFile, type JobFile, markdown, report } from "./report.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });

const args = process.argv.slice(2);
const i = args.indexOf("--out");
const out = i === -1 ? undefined : args[i + 1];
const folder = args.filter((_, j) => j !== i && j !== i + 1)[0];
if (out === undefined || folder === undefined) {
  printer.error("Usage: node src/verdict.ts --out <folder> <folder of records>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

const names = fs.readdirSync(folder).filter((name) => /^records-\d+\.json$/.test(name)).sort();
const files = names.map((name) => JSON.parse(fs.readFileSync(path.join(folder, name), "utf8")) as JobFile);
const limitsPath = fileURLToPath(new URL("../aa-limits.json", import.meta.url));
// With no file, the report has no read: the run is a calibration run for the file.
const aa = fs.existsSync(limitsPath) ? (JSON.parse(fs.readFileSync(limitsPath, "utf8")) as AaLimitsFile) : undefined;
const result = report(files, { limit: CONVOLVE_LIMIT, aa });
fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(result, null, 2) + "\n");
fs.writeFileSync(path.join(out, "report.md"), markdown(result));
printer.line(markdown(result));
const line = gateLine(result.reads, { title: "bench (A34)", enforced: true, reason: result.reason, models: jobModels(files.map((f) => f.env)) });
writeGateLine(line);
// With the variable GATE_RECORD_DIR, the reads also go to a record file. A reader outside the job gets the ratios from it.
writeGateRecord(gateRecord({ gate: "bench-integer", title: "bench (A34)", enforced: true, at: new Date(), ...gateRunPlace(process.env), cases: result.reads }));
if (line !== undefined) process.exitCode = 1;
