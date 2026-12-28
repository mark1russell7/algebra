import integerManifest from "@mark1russell7/integer/package.json" with { type: "json" };
import * as integer from "@mark1russell7/integer/structure";
import rationalManifest from "@mark1russell7/rational/package.json" with { type: "json" };
import * as rational from "@mark1russell7/rational/structure";
import { describe, expect, it } from "vitest";
import { checkPackage, INTEGER_RING, INTEGERS, RATIONAL_FIELD, RATIONALS } from "./catalog-entry.ts";
import type { AnyStructure, PackageManifest, StructureEntry } from "./catalog-entry.ts";

/** The number libraries below this package. They cannot import it, so their checks are here. */
const LIBRARIES: readonly (readonly [PackageManifest, StructureEntry])[] = [
  [integerManifest, integer],
  [rationalManifest, rational],
];

describe("the number libraries", () => {
  it.each(LIBRARIES)("$name passes the check of a type library", (manifest, entry) => {
    const { problems, reports } = checkPackage(manifest, entry);
    expect(problems).toEqual([]);
    expect(reports.length).toBeGreaterThan(0);
  });

  it("a wrong operation in a library fails the check", () => {
    const [TYPE] = (integer as StructureEntry).TYPES;
    const [ring] = TYPE!.structures as readonly [AnyStructure];
    const wrong = { ...integer.INTEGER_MUL, op: { ...integer.INTEGER_MUL.op, apply: (a: bigint, b: bigint) => a * b + 1n } };
    const { problems } = checkPackage(integerManifest, { TYPES: [{ ...TYPE!, structures: [{ ...ring, multiplicative: wrong } as AnyStructure] }] });
    expect(problems.join("\n")).toContain("Z: leftDistributive fails");
  });

  it("the catalog has the same objects as the libraries", () => {
    expect(INTEGERS).toBe(integer.INTEGERS);
    expect(INTEGER_RING).toBe(integer.INTEGER_RING);
    expect(RATIONALS).toBe(rational.RATIONALS);
    expect(RATIONAL_FIELD).toBe(rational.RATIONAL_FIELD);
  });
});
