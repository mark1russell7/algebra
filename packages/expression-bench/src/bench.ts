/**
 * The bench of the time claim of A3: `node src/bench.ts --out <folder> [--rounds 31] [--ms 10] [--cases a,b]
 * [--pairs ft,wt]`. It writes the written functions of the corpus to `written.mjs`. For each case, it starts a fresh
 * process for each pair and for the A/A pair `aa`. `PAIRS` of `cases.ts` names the pairs. The option `--families vex`
 * selects the formulas of Vex, and the pairs with the arm `vex` operate only with it.
 *
 * It writes the raw records to `records-<pair>.jsonl`, the facts of each process to `meta.jsonl`, and the report to
 * `report.json` and `report.md`. The workflow `bench-expression.yml` starts it in CI. Do not start a full run locally.
 *
 * @packageDocumentation
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { corpus, FAMILIES, nodeCount, SEEDS } from "@algebra/expression-corpus";
import { gateLine, gateRecord, type GateRecordCase, gateRunPlace, jobModels, type PairedTime, writeGateLine, writeGateRecord } from "@mark1russell7/rigor-bench";
import { benchEnv } from "@mark1russell7/rigor-bench/fresh";
import { seedsFrom } from "@mark1russell7/rigor-generators";
import { BENCH_FAMILIES, type BenchCase, type PairName, PAIRS } from "./cases.ts";
import { BOUND_LIMIT, type CompileFacts, compileMarkdown, compileRatio, LIMIT, limitReads, markdown, report, sizeMarkdown, speed, speedBySize, speedMarkdown, speedReads, VEX_LIMIT } from "./report.ts";
import { moduleFile, recordModule, writtenModule } from "./source.ts";
import { vexCase, vexModule } from "./vex.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });
/** The progress lines go to stderr, so that stdout has only the result. */
const note = createPrinter({ out: process.stderr });

const USAGE = "Usage: node src/bench.ts --out <folder> [--rounds 31] [--ms 10] [--cases <name,name>] [--seeds <1,2,9-24>] [--families <name,name>]";
const args = process.argv.slice(2);
const option = (key: string, fallback?: string): string | undefined => {
  const i = args.indexOf(key);
  return i === -1 ? fallback : args[i + 1];
};
const out = option("--out");
const rounds = option("--rounds", "31")!;
const ms = option("--ms", "10")!;
if (out === undefined) {
  printer.error(USAGE);
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

const seeds = seedsFrom(option("--seeds"), SEEDS);
const families: readonly string[] = option("--families")?.split(",") ?? FAMILIES;
for (const family of families) if (!(BENCH_FAMILIES as readonly string[]).includes(family)) throw new Error(`The family ${family} does not exist.`);
const vexCases = families.includes("vex") ? seeds.map(vexCase) : [];
const cases: BenchCase[] = [...corpus(seeds).filter((c) => families.includes(c.family)), ...vexCases];
const names = option("--cases")?.split(",") ?? cases.map((c) => c.name);
const nodes = new Map(cases.map((c) => [c.name, nodeCount(c.document)]));
const written = path.resolve(out, "written.mjs");
fs.writeFileSync(written, writtenModule(cases));
for (const c of vexCases) {
  fs.writeFileSync(path.join(out, moduleFile(c.name, "vex")), vexModule(c));
  fs.writeFileSync(path.join(out, moduleFile(c.name, "shared")), recordModule(c));
}

const child = path.join(path.dirname(fileURLToPath(import.meta.url)), "child.ts");
const pairs: PairName[] = [...(option("--pairs", "ft,wt")!.split(",") as PairName[]).filter((p) => p !== "aa"), "aa"];
for (const p of pairs) if (!(p in PAIRS)) throw new Error(`The pair ${p} does not exist.`);
const vexPairs = pairs.filter((p) => PAIRS[p].includes("vex"));
if (vexPairs.length > 0 && families.some((family) => family !== "vex")) throw new Error(`The pair ${vexPairs[0]} operates only with --families vex.`);
const records = Object.fromEntries(pairs.map((p) => [p, [] as PairedTime[]])) as Record<PairName, PairedTime[]>;
const meta: unknown[] = [];
for (const [index, name] of names.entries()) {
  for (const pair of pairs) {
    const result = spawnSync(process.execPath, [child, name, pair, rounds, String(index), ms, written], { encoding: "utf8" });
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
for (const p of pairs) fs.writeFileSync(path.join(out, `records-${p}.jsonl`), jsonl(records[p]));
fs.writeFileSync(path.join(out, "meta.jsonl"), jsonl(meta));
const aa = records.aa;
const results: Record<string, unknown> = {};
const parts: string[] = [];
const reads: GateRecordCase[] = [];
for (const p of pairs) {
  if (p === "aa") continue;
  const [a, b] = PAIRS[p];
  if (p === "ft") {
    const s = speed(records[p], aa);
    const sizes = speedBySize(records[p], aa, (name) => nodes.get(name) ?? 0);
    const compile = compileRatio(meta as CompileFacts[]);
    results[p] = { ...s, sizes, compile };
    reads.push(...speedReads(p, s, sizes));
    parts.push(speedMarkdown(s, `The time of ${b} over the time of ${a}`), sizeMarkdown(sizes), compileMarkdown(compile));
  } else if (a === "vex" && b !== "written" && b !== "plain") {
    // With the bound on, A10 has no limit: the read is the ratio.
    const s = speed(records[p], aa);
    results[p] = s;
    reads.push(...speedReads(p, s));
    parts.push(speedMarkdown(s, `The time of ${b} over the time of ${a}`));
  } else {
    const r = report(records[p], aa, a === "bound" ? BOUND_LIMIT : a === "vex" ? VEX_LIMIT : LIMIT);
    results[p] = r;
    reads.push(...limitReads(p, r));
    parts.push(markdown(r, `A ratio is the time of ${b} over the time of ${a}. The limit is ${r.limit}.`));
  }
}
fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(results, null, 2) + "\n");
fs.writeFileSync(path.join(out, "report.md"), parts.join("\n"));
printer.line(parts.join("\n"));
// A no-read is not a pass: the check of the run shows each case beyond its limit and each read that cannot decide.
writeGateLine(gateLine(reads, { title: "bench-expression", models: jobModels([benchEnv()]) }));
// With the variable GATE_RECORD_DIR, the reads also go to a record file. A reader outside the job gets the ratios from it.
writeGateRecord(gateRecord({ gate: "bench-expression", title: "bench-expression", at: new Date(), ...gateRunPlace(process.env), cases: reads }));
