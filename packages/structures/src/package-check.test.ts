import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { assertPackage, checkPackage } from "./catalog-entry.ts";
import type { PackageManifest, PackageReport, TypeForm } from "./catalog-entry.ts";
import * as example from "./example.test-helper.ts";

const PACKAGE = resolve(import.meta.dirname, "..");

const manifest: PackageManifest = {
  name: "hours",
  exports: { ".": "./src/index.ts", "./structure": "./src/structure.ts" },
  publishConfig: { exports: { ".": "./build/index.js", "./structure": "./build/structure.js" } },
};

const [HOUR] = example.TYPES as readonly [TypeForm<number>];

/** This function checks the example with some changes to its type. */
const checkWith = (change: Partial<Record<keyof TypeForm<number>, unknown>>): PackageReport =>
  checkPackage(manifest, { TYPES: [{ ...HOUR, ...change } as TypeForm<number>] });

const problems = (change: Partial<Record<keyof TypeForm<number>, unknown>>): string => checkWith(change).problems.join("\n");

describe("the example of the entry /structure", () => {
  it("passes the check, with the laws of its domain, its codec, its structure and its map", () => {
    const report = checkPackage(manifest, example);
    expect(report.problems).toEqual([]);
    expect(() => assertPackage(report)).not.toThrow();
    expect(report.reports.map(({ path, law }) => `${path}: ${law}`)).toEqual(
      expect.arrayContaining(["Hour/domain: showAgrees", "hours as numbers: decodesBack", "hours (+): commutative", "hours → face: keepsOperations", "hours → face/target: leftInverse"]),
    );
  });

  it("the document shows the real failure of a clock with 25 hours", () => {
    const wrong = { ...example.HOUR_ADD, op: { ...example.HOUR_ADD.op, apply: (a: number, b: number) => (a + b) % 25 } };
    const report = checkWith({ structures: [wrong], maps: [] });
    const text = `${report.name} has ${report.problems.length} problem(s):\n${report.problems.join("\n")}`;
    expect(readFileSync(join(PACKAGE, "../../docs/TYPE-LIBRARIES.md"), "utf8")).toContain(`\`\`\`text\n${text}\n\`\`\`\n`);
  });

  it("is the example of the document, word for word", () => {
    const code = readFileSync(join(PACKAGE, "src/example.test-helper.ts"), "utf8");
    const document = readFileSync(join(PACKAGE, "../../docs/TYPE-LIBRARIES.md"), "utf8");
    expect(document).toContain(`\`\`\`ts\n${code}\`\`\`\n`);
  });
});

describe("a library that does not have the form fails the check", () => {
  it("a wrong law: the add of a clock with 25 hours", () => {
    const wrong = { ...example.HOUR_ADD, op: { ...example.HOUR_ADD.op, apply: (a: number, b: number) => (a + b) % 25 } };
    const text = problems({ structures: [wrong], maps: [] });
    expect(text).toContain("hours (+): closed fails");
    expect(() => assertPackage(checkWith({ structures: [wrong], maps: [] }))).toThrow(/^hours has \d+ problem\(s\):\nhours \(\+\): closed fails \(seed \d+, case \d+\) at \d+, \d+$/mu);
  });

  it("a wrong codec, a wrong map and a wrong domain", () => {
    const { HOUR_JSON, HOUR_TO_FACE, HOURS } = example;
    expect(problems({ codecs: [{ ...HOUR_JSON, decode: { ...HOUR_JSON.decode, apply: (json: unknown) => ({ tag: "ok", value: json }) } }] })).toContain("hours as numbers: refusesForeign fails");
    expect(problems({ codecs: [{ ...HOUR_JSON, encode: { ...HOUR_JSON.encode, apply: (a: number) => a / 2 } }] })).toContain("hours as numbers: decodesBack fails");
    expect(problems({ maps: [{ ...HOUR_TO_FACE, map: { ...HOUR_TO_FACE.map, apply: (a: number) => a % 11 } }] })).toContain("hours → face: keepsOperations fails");
    const twoTexts = { ...HOURS, show: () => "hour" };
    const { equals: _, ...rest } = HOURS;
    expect(problems({ domain: twoTexts })).toContain("Hour: no codec has the domain as its carrier");
    const library = (domain: typeof HOURS): string =>
      problems({ domain, codecs: [{ ...HOUR_JSON, carrier: domain }], structures: [{ ...example.HOUR_ADD, carrier: domain }], maps: [] });
    expect(library(twoTexts)).toContain("Hour/domain: showAgrees fails");
    expect(library({ ...HOURS, contains: (a) => a < 12 })).toContain("Hour/domain: sampleIsMember fails");
    expect(library({ ...rest, equals: () => false })).toContain("Hour/domain: equalsItself fails");
  });

  it("a refutation that holds", () => {
    const { commutative: _, ...claims } = example.HOUR_ADD.claims;
    const shy = { ...example.HOUR_ADD, claims, refuted: [{ law: "commutative", arguments: [1, 2], note: "it is commutative" }] };
    expect(problems({ structures: [shy], maps: [] })).toBe("hours (+): the refutation of commutative holds");
  });

  it("a missing claim of the level", () => {
    const { associative: _, ...claims } = example.HOUR_ADD.claims;
    const report = checkWith({ structures: [{ ...example.HOUR_ADD, claims }], maps: [] });
    expect(report.problems).toEqual(["hours (+): no claim of associative"]);
  });

  it("a missing part of the form", () => {
    expect(problems({ codecs: [] })).toBe("Hour: no codec has the domain as its carrier");
    expect(problems({ structures: [example.FACE_ADD] })).toBe("Hour: no structure has the domain as its carrier");
    expect(problems({ codecs: undefined, maps: undefined })).toBe("the type Hour has no codecs, no maps");
    expect(problems({ maps: [example.HOUR_ADD] })).toContain("Hour: hours (+) is not a map");
    expect(problems({ codecs: [example.HOUR_JSON, example.HOUR_ADD] })).toContain("Hour: hours (+) is not a codec");
  });

  it("a field with a wrong kind of value gives a problem as text, and the check does not throw", () => {
    expect(problems({ codecs: {}, maps: null })).toBe("the type Hour has no maps");
    expect(problems({ codecs: {}, maps: "none" })).toBe("Hour: codecs is an object, not a list\nHour: maps is a string, not a list");
    expect(problems({ codecs: [null], structures: [example.HOUR_ADD, 1] })).toBe("Hour: codecs[0] is null, not an object\nHour: structures[1] is a number, not an object");
    expect(problems({ domain: "hours" })).toBe("Hour: domain is a string, not an object");
    expect(problems({ name: 12 })).toBe("the name of a type is a number, not a string");
    expect(checkPackage(manifest, { TYPES: [null] } as never).problems).toEqual(["an entry of TYPES is null, not an object"]);
  });

  it("a missing entry in the manifest or in the module", () => {
    expect(checkPackage({ name: "hours", exports: { ".": "./src/index.ts" } }, example).problems).toEqual(["the field exports has no ./structure"]);
    expect(checkPackage({ ...manifest, publishConfig: { exports: {} } }, example).problems).toEqual(["the field publishConfig.exports has no ./structure"]);
    expect(checkPackage({ name: "hours", exports: manifest.exports }, example).problems).toEqual([]);
    expect(checkPackage(manifest, {}).problems).toEqual(["the entry ./structure exports no type in TYPES"]);
  });
});
