import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { corpusCase, SEEDS } from "@algebra/expression-corpus";
import { compileTape, rootError } from "@mark1russell7/expression";
import type { PairedTime } from "@mark1russell7/rigor-bench";
import { app, type Expr, lit, ref } from "@mark1russell7/vex";
import { afterAll, describe, expect, it } from "vitest";
import { BENCH_FAMILIES, benchCaseOf, documentOf, familyOf, FORMULAS, moduleFile, type OverRecords, overRecords, plainTape, recordCaseOf, recordModule, recordsOf, report, speed, VEX_LIMIT, vexCase, vexModule } from "./index.ts";

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "expression-bench-vex-"));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

/** This function writes the source of a module and imports it. */
async function load<T>(file: string, source: string): Promise<T> {
  const full = path.join(folder, file);
  fs.writeFileSync(full, source);
  return (await import(pathToFileURL(full).href)) as T;
}

type Shared = { written: OverRecords; boundOf: (root: typeof rootError) => OverRecords };
const values = (results: ReturnType<OverRecords>): number[] => results.map((r) => (typeof r === "number" ? r : r.value));

describe("the family vex", () => {
  it("gives each formula one time in the default seeds, with finite records", () => {
    const cases = SEEDS.map(vexCase);
    expect(new Set(cases.map((c) => JSON.stringify(c.document))).size).toBe(FORMULAS.length);
    for (const c of cases) {
      expect(benchCaseOf(c.name)).toEqual(c);
      expect(familyOf(c.name)).toBe("vex");
      expect(recordsOf(c).flatMap((r) => Object.values(r)).every(Number.isFinite), c.name).toBe(true);
    }
    expect(vexCase(9).document).toEqual(vexCase(1).document);
    expect(vexCase(9).points).not.toEqual(vexCase(1).points);
    expect(BENCH_FAMILIES.at(-1)).toBe("vex");
    expect(() => vexCase(0)).toThrow(RangeError);
  });

  it("gives the same value for each arm at each record", async () => {
    for (const seed of Array.from({ length: 24 }, (_, i) => i + 1)) {
      const c = vexCase(seed);
      const records = recordsOf(c);
      const vex = await load<{ run: (records: unknown, vars: unknown) => number[] }>(moduleFile(c.name, "vex"), vexModule(c));
      const shared = await load<Shared>(moduleFile(c.name, "shared"), recordModule(c));
      const want = vex.run(records, {});
      expect(want.every(Number.isFinite), c.name).toBe(true);
      const tape = compileTape(c.document);
      if (!tape.ok) throw new Error(c.name);
      const taped = overRecords((v) => tape.value.evaluate(v), c.variables)(records);
      const bound = shared.boundOf(rootError)(records);
      expect(shared.written(records), c.name).toStrictEqual(want);
      expect(overRecords(plainTape(c.document), c.variables)(records), c.name).toStrictEqual(want);
      expect(values(taped), c.name).toStrictEqual(want);
      // The two arms with the bound on give the same bound, and each bound is finite.
      expect(bound, c.name).toStrictEqual(taped);
      expect(bound.every((r) => typeof r === "object" && Number.isFinite(r.error)), c.name).toBe(true);
      expect(recordCaseOf(c, shared.written).run()).toBe(want.reduce((a, b) => a + b, 0));
    }
  });

  it("refuses a record with a field that is not a number, as the module of Vex does", async () => {
    const c = vexCase(1);
    const bad = [{ ...recordsOf(c)[0], qty: "3" }] as unknown as Parameters<OverRecords>[0];
    const vex = await load<{ run: (records: unknown, vars: unknown) => unknown }>("bad-vex.mjs", vexModule(c));
    const shared = await load<Shared>("bad-shared.mjs", recordModule(c));
    expect(() => vex.run(bad, {})).toThrow("record 0");
    expect(() => shared.written(bad)).toThrow("record 0");
    expect(() => shared.boundOf(rootError)(bad)).toThrow("record 0");
    expect(() => overRecords(plainTape(c.document), c.variables)(bad)).toThrow("record 0");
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

  it("has no plain tape for a root that is not a square root", () => {
    expect(() => plainTape({ type: "root", value: { radicand: { type: "var", value: "x" }, index: 3 } })).toThrow(RangeError);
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
});
