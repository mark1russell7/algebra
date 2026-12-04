import { convolve } from "@mark1russell7/integer";
import { describe, expect, it } from "vitest";
import { allCases, caseId, LONG_FACTOR, listsOf, parseCase } from "./cases.ts";

describe("the cases", () => {
  it("gives each case one id, and reads each id back", () => {
    const ids = allCases().map(caseId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const spec of allCases()) expect(parseCase(caseId(spec))).toEqual(spec);
  });

  it("refuses an id that is not a case", () => {
    for (const id of ["", "n64-b16", "n0-b16-square", "n64-b16-wide", "n64-b016-square", " n64-b16-square"]) {
      expect(() => parseCase(id)).toThrow(RangeError);
    }
  });

  it("gives the same lists in each process, with exactly the bits of the case", () => {
    for (const spec of [parseCase("n12-b16-square"), parseCase("n8-b64-long"), parseCase("n4-b256-square")]) {
      const [a, b] = listsOf(spec);
      expect(listsOf(spec)).toEqual([a, b]);
      expect(a.length).toBe(spec.length);
      expect(b.length).toBe(spec.shape === "long" ? spec.length * LONG_FACTOR : spec.length);
      for (const value of [...a, ...b]) expect((value < 0n ? -value : value).toString(2).length).toBe(spec.bits);
      expect([...a, ...b].some((value) => value < 0n)).toBe(true);
      expect(convolve(a, b, { method: "kronecker" })).toEqual(convolve(a, b, { method: "schoolbook" }));
    }
  });
});
