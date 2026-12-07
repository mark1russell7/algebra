import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { orientNames, parseNearMisses, presetOfRecord } from "./presets.ts";

const json: unknown = JSON.parse(readFileSync(new URL("../data/near-misses.json", import.meta.url), "utf8"));

describe("the preset loader", () => {
  it("reads the records of the census", () => {
    const file = parseNearMisses(json);
    expect(file.records.length).toBeGreaterThan(0);
    expect(file.note.length).toBeGreaterThan(0);
  });

  it("makes a preset of each record", () => {
    const file = parseNearMisses(json);
    file.records.forEach((record, k) => {
      const preset = presetOfRecord(record, k);
      expect(preset.id).toBe(`record-${k}`);
      expect(preset.signs).toHaveLength(record.flips.length);
      expect(preset.view).toEqual({ ox: 0, oy: 0, step: 1, n: 256 });
    });
  });

  it("moves the third point of an orientation", () => {
    expect(orientNames("orient(c,d,a)")).toEqual(["c", "d", "a"]);
    expect(orientNames("diff(x1,y1)")).toBeNull();
    // A fixed record, so the test does not hang on which signs a census finds.
    const fixed = parseNearMisses({
      note: "a fixed record",
      records: [{ predicate: "segmentPair", case: "fixed", fn: "fixed", via: "fixed", input: { a: [0, 0], b: [4, 4], c: [0, 4], d: [4, 0] }, flips: [{ name: "orient(c,d,a)" }, { name: "orient(a,b,d)" }] }],
    }).records[0];
    if (!fixed) throw new Error("The fixed record is missing.");
    expect(presetOfRecord(fixed, 0).signs.map((s) => s.move)).toEqual([["ax", "ay"], ["dx", "dy"]]);
  });

  it("moves the third point of each orientation of the census", () => {
    const file = parseNearMisses(json);
    file.records.forEach((record, k) => {
      presetOfRecord(record, k).signs.forEach((sign, s) => {
        const names = orientNames(record.flips[s]?.name ?? "");
        if (names !== null) expect(sign.move).toEqual([`${names[2]}x`, `${names[2]}y`]);
      });
    });
  });

  it("refuses a bad file", () => {
    expect(() => parseNearMisses(null)).toThrow(TypeError);
    expect(() => parseNearMisses({ note: "x", records: [{ predicate: "nothing", flips: [{ name: "a" }] }] })).toThrow(/unknown predicate/);
    expect(() => parseNearMisses({ note: "x", records: [{ predicate: "segmentPair", flips: [{ name: "orient(z,z,z)" }] }] })).toThrow(/no such sign/);
  });
});
