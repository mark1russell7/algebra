import fs from "node:fs";
import type { PairedTime } from "@mark1russell7/rigor-bench";
import { compileTape } from "@mark1russell7/expression";
import { describe, expect, it } from "vitest";
import { PLAIN_PAIRS, report, valuesHash, VEX_LIMIT, vexCase, type VexPair, type VexReport } from "./index.ts";

const folder = new URL("../results/2026-12-29-vex/", import.meta.url);
const read = (file: string): string => fs.readFileSync(new URL(file, folder), "utf8");
const records = (pair: VexPair | "aa"): PairedTime[] =>
  read(`records-${pair}.jsonl`)
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as PairedTime);

describe("the kept run of the family vex", () => {
  const kept = JSON.parse(read("report.json")) as VexReport;
  const aa = records("aa");

  it("gives the same verdicts from its raw records", () => {
    // The run is older than the pair ve.
    const pairs = PLAIN_PAIRS.filter((pair) => kept.pairs[pair] !== undefined);
    expect(pairs).toEqual(["vw", "vp", "vc"]);
    for (const pair of pairs) {
      const made = report(records(pair), aa, VEX_LIMIT);
      expect(JSON.parse(JSON.stringify(made)), pair).toEqual(kept.pairs[pair]);
    }
  });

  it("has the form of compileTape over columns within the limit on each formula, and the form of one call beyond it", () => {
    const outcomes = (pair: VexPair) => report(records(pair), aa, VEX_LIMIT).all.cases.map((c) => [c.case, c.outcome]);
    const names = Array.from({ length: 8 }, (_, i) => `vex/s${i + 1}`);
    expect(outcomes("vc")).toEqual(names.map((name) => [name, "within"]));
    expect(outcomes("vp")).toEqual(names.map((name) => [name, "beyond"]));
  });

  it("has the records and the values that the present code gives for the same formulas", () => {
    for (const [name, facts] of Object.entries(kept.cases)) {
      const c = vexCase(Number(name.slice("vex/s".length)));
      const tape = compileTape(c.document, { variables: c.variables, bounds: false });
      if (!tape.ok) throw new Error(tape.error.reason);
      expect(valuesHash(c.points.flat()), name).toBe(facts.records);
      expect(valuesHash(c.points.map((p) => tape.value.evaluate(p))), name).toBe(facts.values);
    }
  });
});
