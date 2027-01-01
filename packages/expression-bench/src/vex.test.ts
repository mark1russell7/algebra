import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { corpusCase, SEEDS } from "@algebra/expression-corpus";
import { compileTape, emitTape, rootError } from "@mark1russell7/expression";
import * as rules from "@mark1russell7/expression/bounds";
import type { PairedTime } from "@mark1russell7/rigor-bench";
import { benchEnv } from "@mark1russell7/rigor-bench/fresh";
import { app, type Expr, lit, ref } from "@mark1russell7/vex";
import { afterAll, describe, expect, it } from "vitest";
import { armOver, BENCH_FAMILIES, benchCaseOf, documentOf, familyOf, FORMULAS, keepRun, moduleFile, type OverRecords, PLAIN_PAIRS, type RecordModule, recordModule, recordsOf, report, sameHashes, speed, sumOf, valuesHash, VEX_LIMIT, VEX_PAIRS, type VexArm, type VexCase, vexCase, vexModule, type VexReport, workOf } from "./index.ts";

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "expression-bench-vex-"));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

/** This function writes the source of a module and imports it. */
async function load<T>(file: string, source: string): Promise<T> {
  const full = path.join(folder, file);
  fs.writeFileSync(full, source);
  return (await import(pathToFileURL(full).href)) as T;
}

const ARMS: readonly VexArm[] = ["vex", ...Object.values(VEX_PAIRS)];

/** This function gives each arm of a case, from the modules that a run writes. */
async function armsOf(c: VexCase): Promise<Record<VexArm, OverRecords>> {
  const vex = await load<RecordModule>(moduleFile(c.name, "vex"), vexModule(c));
  const shared = await load<RecordModule>(moduleFile(c.name, "shared"), recordModule(c));
  return Object.fromEntries(ARMS.map((arm) => [arm, armOver(arm, arm === "vex" ? vex : shared, c.document, { compileTape, rootError, rules })])) as Record<VexArm, OverRecords>;
}

describe("the family vex", () => {
  it("gives each formula one time in the default seeds, with finite records", () => {
    const cases = SEEDS.map(vexCase);
    expect(new Set(cases.map((c) => JSON.stringify(c.document))).size).toBe(FORMULAS.length);
    for (const c of cases) {
      expect(familyOf(c.name)).toBe("vex");
      expect(recordsOf(c).flatMap((r) => Object.values(r)).every(Number.isFinite), c.name).toBe(true);
    }
    expect(vexCase(9).document).toEqual(vexCase(1).document);
    expect(vexCase(9).points).not.toEqual(vexCase(1).points);
    expect(BENCH_FAMILIES.at(-1)).toBe("vex");
    expect(() => vexCase(0)).toThrow(RangeError);
    expect(() => benchCaseOf("vex/s1")).toThrow(RangeError);
  });

  it("gives the same value for each arm at each record", async () => {
    for (const seed of Array.from({ length: 24 }, (_, i) => i + 1)) {
      const c = vexCase(seed);
      const records = recordsOf(c);
      const arms = await armsOf(c);
      const want = arms.vex(records) as readonly number[];
      expect(want.length).toBe(records.length);
      for (const arm of ARMS) {
        const got = arms[arm](records);
        expect(got.map((r) => (typeof r === "number" ? r : r.value)), `${c.name} ${arm}`).toStrictEqual([...want]);
        expect(valuesHash(got), `${c.name} ${arm}`).toBe(valuesHash(want));
        expect(sumOf(got)).toBe(want.reduce((a, b) => a + b, 0));
      }
      // The arms with the bound on give the same bound, and each bound is finite.
      const bound = arms.bound(records);
      expect(arms.emittedBound(records), c.name).toStrictEqual(bound);
      expect(bound, c.name).toStrictEqual(arms.tape(records));
      expect(bound.every((r) => typeof r === "object" && Number.isFinite(r.error)), c.name).toBe(true);
    }
  });

  it("refuses a record with a field that is not a number, as the module of Vex does", async () => {
    const c = vexCase(1);
    const arms = await armsOf(c);
    const records = recordsOf(c);
    const bad = [records[0], { ...records[1], qty: "3" }] as unknown as Parameters<OverRecords>[0];
    for (const arm of ARMS) expect(() => arms[arm](bad), arm).toThrow("record 1");
  });

  it("has no arm with an unknown name", async () => {
    const c = vexCase(1);
    const shared = await load<RecordModule>(moduleFile(c.name, "shared"), recordModule(c));
    expect(() => armOver("other" as VexArm, shared, c.document, { compileTape, rootError, rules })).toThrow(RangeError);
  });
});

describe("the work of one record", () => {
  it("is not more in the tape than in the module of Vex", () => {
    const rows = FORMULAS.map((f, i) => {
      const { vex, tree, tape } = workOf(vexCase(i + 1));
      return [f.name, vex.operations, vex.fieldReads, tree.instructions, tape.loads, tape.instructions];
    });
    expect(rows).toEqual([
      ["the amount due of an invoice line", 3, 3, 6, 3, 3],
      ["the closing balance of a loan month", 4, 5, 8, 4, 4],
      ["one step of heat at a cell", 9, 9, 14, 5, 9],
      ["the push between two nodes", 11, 11, 16, 5, 8],
      ["the distance of two points", 8, 8, 12, 4, 6],
      ["the cross product of an edge", 3, 4, 7, 4, 3],
      ["the part of an edge in a centroid", 7, 7, 12, 5, 7],
      ["the area that two boxes share", 13, 12, 21, 8, 13],
    ]);
    for (const [name, operations, reads, , loads, instructions] of rows as [string, number, number, number, number, number][]) {
      expect(instructions, name).toBeLessThanOrEqual(operations);
      expect(loads, name).toBeLessThanOrEqual(reads);
    }
  });
});

describe("the code of emitTape for one record", () => {
  it("has fewer checks of a finite number than the module of Vex, and not more operations", () => {
    const rows = FORMULAS.map((f, i) => {
      const c = vexCase(i + 1);
      const made = emitTape(c.document, { variables: c.variables, bounds: false, notFinite: "return VEX_ERROR;" });
      if (!made.ok) throw new Error(made.error.reason);
      const checks = made.value.statements.filter((s) => s.startsWith("if (")).length;
      return [f.name, workOf(c).vex.operations, made.value.statements.length - checks - c.variables.length, checks];
    });
    // Vex examines each operation, so its count of checks is its count of operations.
    expect(rows).toEqual([
      ["the amount due of an invoice line", 3, 3, 1],
      ["the closing balance of a loan month", 4, 4, 1],
      ["one step of heat at a cell", 9, 9, 1],
      ["the push between two nodes", 11, 8, 2],
      ["the distance of two points", 8, 6, 1],
      ["the cross product of an edge", 3, 3, 1],
      ["the part of an edge in a centroid", 7, 7, 2],
      ["the area that two boxes share", 13, 13, 7],
    ]);
    for (const [name, operations, emitted, checks] of rows as [string, number, number, number][]) {
      expect(emitted, name).toBeLessThanOrEqual(operations);
      expect(checks, name).toBeLessThan(operations);
    }
  });
});

describe("the hashes of a run", () => {
  const child = (arm: string, values: string, records = "r") => ({ arm, case: "vex/s1", fields: { extra: { values, records } } });

  it("are one hash of the records and one of the values for each case", () => {
    expect(sameHashes([child("vex", "v"), child("vp", "v")])).toEqual({ "vex/s1": { values: "v", records: "r" } });
    expect(() => sameHashes([child("vex", "v"), child("vp", "w")])).toThrow("The arm vp gave other values for vex/s1");
    expect(() => sameHashes([child("vex", "v"), child("vp", "v", "s")])).toThrow("The arm vp read other records of vex/s1");
    expect(() => sameHashes([{ arm: "vp", case: "vex/s1" }])).toThrow("gave no hash");
  });

  it("change with the last bit of one value, and refuse a value that is not finite", () => {
    expect(valuesHash([1, 0.1 + 0.2])).not.toBe(valuesHash([1, 0.3]));
    expect(valuesHash([0])).not.toBe(valuesHash([-0]));
    expect(valuesHash([{ value: 1, error: 2 }])).toBe(valuesHash([1]));
    expect(() => valuesHash([1, Number.NaN])).toThrow("The result 1 is not a finite number");
  });
});

describe("documentOf", () => {
  it("translates negate, and refuses each part that has no kind", () => {
    expect(documentOf(app("negate", ref("x")))).toEqual({ type: "neg", value: { type: "var", value: "x" } });
    const refused: readonly (readonly [Expr, string])[] = [
      [app("hypot", ref("x"), ref("y")), "hypot"],
      [app("toString", ref("x"), ref("y")), "toString"],
      [app("sum", { tag: "each", axis: { t: "all" }, body: ref("x") }), "each"],
      [lit("text"), "lit"],
      [ref("x", [{ t: "origin" }]), "ref"],
    ];
    for (const [program, part] of refused) expect(() => documentOf(program), part).toThrow(part);
  });
});

describe("the report of the family vex", () => {
  const rec = (seed: number, round: number, ratio: number): PairedTime => ({ case: `vex/s${seed}`, round, first: round % 2 === 0 ? "a" : "b", a: 10, b: 10 * ratio });
  const rows = (ratio: number, step: number): PairedTime[] => SEEDS.flatMap((s) => [0, 1, 2, 3, 4, 5, 6, 7].map((r) => rec(s, r, ratio + (r - 3.5) * step)));

  it("has a row of the family, and its limit holds for an equal arm and fails for a slow arm", () => {
    const aa = rows(1, 0.002);
    const equal = report(rows(1, 0.001), aa, VEX_LIMIT);
    expect(equal.all.outcome).toBe("within");
    expect(equal.families.map((f) => f.family)).toEqual(["vex"]);
    expect(report(rows(1.5, 0.001), aa, VEX_LIMIT).all.outcome).toBe("beyond");
    expect(speed(rows(3, 0.001), aa).families).toMatchObject([{ family: "vex", outcome: "slower" }]);
  });
});

describe("the command", () => {
  const bench = fileURLToPath(new URL("./bench.ts", import.meta.url));
  const start = (...args: string[]) => spawnSync(process.execPath, [bench, ...args], { encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: "" } });

  it("refuses a pair of Vex on the corpus", () => {
    const result = start("--out", path.join(folder, "refused"), "--pairs", "vw", "--families", "small");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("--families vex");
    expect(corpusCase("small", 1).family).toBe("small");
  });

  it("refuses the family vex next to a family of the corpus", () => {
    const result = start("--out", path.join(folder, "mixed"), "--families", "vex,small");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("a run of its own");
  });

  it("refuses a case that the seeds do not give", () => {
    const result = start("--out", path.join(folder, "unknown"), "--families", "vex", "--seeds", "1-8", "--cases", "vex/s1,vex/s9");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("The seeds of the run give no case vex/s9");
  });

  describe("keeps the raw records of a run with a fault", () => {
    const time = (round: number): PairedTime => ({ case: "vex/s1", round, a: 1, b: 1 }) as PairedTime;
    const child = (arm: string, values: string) => ({ arm, case: "vex/s1", fields: { extra: { records: "r", values } } });
    const good = { env: benchEnv(), pairs: { "vex~aa": [time(0)], vc: [time(0)] }, children: [child("vex", "v"), child("vc", "v")] } as unknown as Parameters<typeof keepRun>[1];
    const asked = { cases: ["vex/s1"], pairs: ["vc"], rounds: 1, ms: 1 } as const;
    const lines = (out: string, file: string): readonly string[] => fs.readFileSync(path.join(out, file), "utf8").trim().split("\n").filter((line) => line !== "");
    const kept = (name: string, run: typeof good, more: Partial<Parameters<typeof keepRun>[2]> = {}) => {
      const out = path.join(folder, name);
      fs.mkdirSync(out);
      return { out, keep: () => keepRun(out, run, { ...asked, ...more }) };
    };

    it("with no fault, it gives the parts", () => {
      expect(kept("good", good).keep()).toEqual({ aa: [time(0)], pairs: { vc: [time(0)] }, hashes: { "vex/s1": { records: "r", values: "v" } } });
    });
    it("with other values, the times and the hashes of each process are in the files", () => {
      const { out, keep } = kept("values", { ...good, children: [child("vex", "v"), child("vc", "w")] } as unknown as typeof good);
      expect(keep).toThrow("The arm vc gave other values for vex/s1");
      expect(lines(out, "records-vc.jsonl")).toEqual([JSON.stringify(time(0))]);
      expect(lines(out, "meta.jsonl").slice(1)).toEqual([child("vex", "v"), child("vc", "w")].map((c) => JSON.stringify(c)));
    });
    it("with no record of a pair, it names the pair", () => {
      expect(kept("no-aa", { ...good, pairs: { vc: [time(0)] } } as unknown as typeof good).keep).toThrow("The run gave no record for the pair aa");
      expect(kept("no-vc", { ...good, pairs: { "vex~aa": [time(0)] } } as unknown as typeof good).keep).toThrow("The run gave no record for the pair vc");
    });
    it("with no process of a case, it names the case", () => {
      expect(kept("no-case", good, { cases: ["vex/s1", "vex/s2"] }).keep).toThrow("The run gave no process for the case vex/s2");
      const { children: _children, ...without } = good;
      expect(kept("no-children", without).keep).toThrow("The run gave no process for the case vex/s1");
    });
  });

  it("does a small run in fresh processes, and keeps the records, the hashes and the counts", { timeout: 120_000 }, () => {
    const out = path.join(folder, "run");
    const result = start("--out", out, "--families", "vex", "--cases", "vex/s1", "--pairs", "vc,vb", "--rounds", "2", "--ms", "0.1");
    expect(result.stderr).toContain("processes");
    // A run with an error writes no report, and its reason is in stderr.
    expect(fs.existsSync(path.join(out, "report.json")), result.stderr).toBe(true);
    // The verdict of a run this small is noise, so the test reads only the form.
    const made = JSON.parse(fs.readFileSync(path.join(out, "report.json"), "utf8")) as VexReport;
    expect(Object.keys(made.pairs)).toEqual(["vc", "vb"]);
    expect(made.pairs.vc).toMatchObject({ limit: VEX_LIMIT });
    expect(made.cases["vex/s1"]?.counts).toEqual(workOf(vexCase(1)));
    expect(made.cases["vex/s1"]?.values).toMatch(/^[0-9a-f]{16}$/);
    for (const pair of ["vc", "vb", "aa"]) {
      const lines = fs.readFileSync(path.join(out, `records-${pair}.jsonl`), "utf8").trim().split("\n").map((line) => JSON.parse(line) as PairedTime);
      expect(lines.map((line) => [line.case, line.round])).toEqual([["vex/s1", 0], ["vex/s1", 1]]);
      expect(lines.every((line) => line.a > 0 && line.b > 0)).toBe(true);
    }
    // One line for the run, and one line with the hashes for each process: the arms vex, vc, vb and the second vex, two rounds.
    const meta = fs.readFileSync(path.join(out, "meta.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line) as { readonly processes?: number; readonly fields?: { readonly extra?: { readonly values?: string } } });
    expect(meta[0]).toMatchObject({ processes: 8 });
    expect(meta.slice(1).map((line) => line.fields?.extra?.values)).toEqual(Array.from({ length: 8 }, () => made.cases["vex/s1"]?.values));
    expect(fs.readFileSync(path.join(out, "report.md"), "utf8")).toContain("the amount due of an invoice line");
    expect(PLAIN_PAIRS).toEqual(["vw", "ve", "vp", "vc"]);
  });
});
