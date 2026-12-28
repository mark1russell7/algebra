import { rational } from "@mark1russell7/rational";
import { checkClaims, checkPackage } from "@mark1russell7/structures/catalog";
import type { AnyStructure, PackageManifest, TypeForm } from "@mark1russell7/structures/catalog";
import { describe, expect, it } from "vitest";
import manifest from "../package.json" with { type: "json" };
import { matrix, vector } from "./index.ts";
import type { Vector } from "./index.ts";
import * as entry from "./structure.ts";

const [VECTOR] = entry.TYPES as readonly [TypeForm<Vector>];

const failuresOf = (structure: AnyStructure): readonly string[] =>
  checkClaims(structure)
    .filter((report) => report.failure !== null)
    .map((report) => report.law);

describe("the entry /structure of the vectors", () => {
  it("passes the check of a type library", () => {
    expect(checkPackage(manifest satisfies PackageManifest, entry).problems).toEqual([]);
  });

  it("holds in each small dimension, and in a map with no rows", () => {
    for (const dimension of [0, 1, 4]) {
      const space = entry.vectorSpace(dimension);
      expect([space.text, space.add, space.scaling].flatMap(failuresOf)).toEqual([]);
    }
    expect(failuresOf(entry.matrixMap([], entry.SPACE, entry.vectorSpace(0)))).toEqual([]);
  });

  it("a wrong operation fails the check", () => {
    const { add, scaling } = entry.SPACE;
    const shifted = { ...scaling, act: { ...scaling.act, apply: (k, a) => a.map((value) => rational(value.n * k.n + value.d, value.d)) } } satisfies typeof scaling;
    expect(failuresOf(shifted)).toEqual(expect.arrayContaining(["actionIdentity", "actionAssociative", "actionDistributive"]));
    const [map] = VECTOR.maps;
    const affine = { ...map!, map: { ...map!.map, apply: () => vector([1, 0]) } };
    expect(failuresOf(affine)).toEqual(["keepsOperations", "keepsIdentities", "keepsInverses"]);
    const firstOnly = { ...add, op: { ...add.op, apply: (a: Vector) => a } };
    expect(checkPackage(manifest, { TYPES: [{ ...VECTOR, structures: [firstOnly], maps: [] }] }).problems.join("\n")).toContain("Q^3 (+): commutative fails");
  });

  it("refuses a bad dimension, and a matrix of the wrong size", () => {
    for (const dimension of [-1, 1.5, Number.NaN]) expect(() => entry.vectorSpace(dimension)).toThrow(RangeError);
    expect(() => entry.matrixMap(matrix([[1, 2]]), entry.SPACE, entry.PLANE)).toThrow("linear: the matrix does not send Q^3 to Q^2");
    expect(() => entry.matrixMap(matrix([[1, 2], [3, 4]]), entry.SPACE, entry.PLANE)).toThrow(RangeError);
  });

  it("goes to JSON and back", () => {
    const { encode, decode } = entry.PLANE.text;
    const value = vector(["1/2", -3]);
    expect(JSON.stringify(encode.apply(value))).toBe('["1/2","-3"]');
    expect(decode.apply(["1/2", "-3"])).toEqual({ tag: "ok", value });
    expect(decode.apply(["1/2", 3])).toMatchObject({ tag: "err" });
  });
});
