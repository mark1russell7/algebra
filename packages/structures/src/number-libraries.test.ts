import integerManifest from "@mark1russell7/integer/package.json" with { type: "json" };
import * as integer from "@mark1russell7/integer/structure";
import intervalManifest from "@mark1russell7/interval/package.json" with { type: "json" };
import * as interval from "@mark1russell7/interval/structure";
import rationalManifest from "@mark1russell7/rational/package.json" with { type: "json" };
import * as rational from "@mark1russell7/rational/structure";
import { random } from "@mark1russell7/rigor-generators";
import type { Random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { checkClaims, checkPackage, conforms, DOUBLE_ADD, INTEGER_RING, INTEGERS, operationFields, partsOf, RATIONAL_FIELD, RATIONALS } from "./catalog-entry.ts";
import type { AnyStructure, Codec, PackageManifest, StructureEntry, StructureMap, TypeForm } from "./catalog-entry.ts";

interface Library {
  readonly manifest: PackageManifest;
  readonly entry: StructureEntry;
}

/** The number libraries below this package. They do not import it, so their checks are here. */
const LIBRARIES: readonly Library[] = [
  { manifest: integerManifest, entry: integer },
  { manifest: rationalManifest, entry: rational },
  { manifest: intervalManifest, entry: interval },
];

const allTypes: readonly TypeForm<any>[] = LIBRARIES.flatMap(({ entry }) => entry.TYPES);

/** Each structure of a list, with its parts. */
const withParts = (structures: readonly AnyStructure[]): readonly AnyStructure[] =>
  structures.flatMap((structure) => [structure, ...withParts(partsOf(structure).map(([, part]) => part))]);

/** The laws of a structure that fail. The laws of its parts are not in the list. */
const failuresOf = (structure: AnyStructure): readonly string[] =>
  checkClaims(structure)
    .filter((report) => report.path === structure.name && report.failure !== null)
    .map((report) => report.law);

/** One wrong operation for each field that holds an operation. */
const wrongOperation = (structure: AnyStructure, field: string): unknown => {
  const operation = (structure as unknown as Record<string, any>)[field];
  const value: unknown = structure.carrier.sample(random(5));
  const wrong: Readonly<Record<string, unknown>> = {
    op: { ...operation, apply: (a: unknown) => a },
    identity: { ...operation, value },
    inverse: { ...operation, apply: (a: unknown) => a },
    leq: { ...operation, apply: () => true },
    encode: { ...operation, apply: () => "0" },
    decode: { ...operation, apply: () => ({ tag: "ok", value }) },
  };
  if (!Object.hasOwn(wrong, field)) throw new Error(`no wrong operation for the field ${field}`);
  return wrong[field];
};

describe("the number libraries", () => {
  it.each(LIBRARIES)("$manifest.name passes the check of a type library", ({ manifest, entry }) => {
    const { problems, reports } = checkPackage(manifest, entry);
    expect(problems).toEqual([]);
    expect(reports.length).toBeGreaterThan(0);
  });

  it("the catalog has the same objects as the libraries", () => {
    expect(INTEGERS).toBe(integer.INTEGERS);
    expect(INTEGER_RING).toBe(integer.INTEGER_RING);
    expect(RATIONALS).toBe(rational.RATIONALS);
    expect(RATIONAL_FIELD).toBe(rational.RATIONAL_FIELD);
  });

  it("each rounded sum states that it is not associative", () => {
    expect(DOUBLE_ADD.refuted?.map(({ law }) => law)).toEqual(["associative"]);
    expect(interval.INTERVAL_ADD.refuted.map(({ law }) => law)).toEqual(["associative"]);
    expect(rational.RATIONAL_ADD.claims.associative).toBe(true);
    expect(integer.INTEGER_ADD.claims.associative).toBe(true);
  });
});

describe("a wrong operation fails a law", () => {
  const structures = withParts(allTypes.flatMap((type) => [...type.codecs, ...type.structures]));
  const cases = structures.flatMap((structure) => operationFields(structure.level).map((field) => ({ name: structure.name, field, structure })));

  it.each(cases)("$name: $field", ({ structure, field }) => {
    const wrong = { ...structure, [field]: wrongOperation(structure, field) } as AnyStructure;
    expect(conforms(wrong)).toEqual([]);
    expect(failuresOf(structure)).toEqual([]);
    expect(failuresOf(wrong)).not.toEqual([]);
  });

  it("the cases have each kind of operation", () => {
    expect([...new Set(cases.map(({ field }) => field))].sort()).toEqual(["decode", "encode", "identity", "inverse", "leq", "op"]);
  });
});

describe("the maps between the numbers", () => {
  const { INTEGER_TO_RATIONAL, INTEGER_TO_RATIONAL_ORDER } = rational;
  const { enclose, RATIONAL_TO_INTERVAL, RATIONAL_TO_INTERVAL_ADD, RATIONAL_TO_INTERVAL_MUL } = interval;

  it("the libraries have five maps, and each map claims what it keeps", () => {
    const claimed = allTypes.flatMap((type) => type.maps).map((map) => [map.name, Object.keys(map.claims).filter((law) => law !== "mapClosed")]);
    expect(claimed).toEqual([
      ["Z → Q", ["keepsOperations", "keepsIdentities", "keepsInverses", "injective"]],
      ["Z (≤) → Q (≤)", ["keepsOperations", "keepsOrder", "injective"]],
      ["Q (≤) → intervals", ["keepsOperations", "keepsOrder"]],
      ["Q (+) → intervals", ["keepsIdentities", "keepsOperationsWithin"]],
      ["Q (×) → intervals", ["keepsOperationsWithin"]],
    ]);
  });

  const withMap = <A, B>(map: StructureMap<A, B>, apply: (a: A) => B): StructureMap<A, B> => ({ ...map, map: { ...map.map, apply } });

  it.each<readonly [string, AnyStructure, readonly string[]]>([
    ["one more", withMap(INTEGER_TO_RATIONAL, (a) => ({ n: a + 1n, d: 1n })), ["keepsOperations", "keepsIdentities", "keepsInverses", "injective"]],
    ["the negative", withMap(INTEGER_TO_RATIONAL_ORDER, (a) => ({ n: -a, d: 1n })), ["keepsOperations", "keepsOrder", "injective"]],
    ["not in lowest terms", withMap(INTEGER_TO_RATIONAL, (a) => ({ n: 2n * a, d: 2n })), ["mapClosed"]],
    ["the negative interval", withMap(RATIONAL_TO_INTERVAL, (a) => enclose({ n: -a.n, d: a.d })), ["keepsOperations", "keepsOrder"]],
    ["the numerator, for the sum", withMap(RATIONAL_TO_INTERVAL_ADD, (a) => enclose({ n: a.n, d: 1n })), ["keepsOperationsWithin"]],
    ["one more, for the sum", withMap(RATIONAL_TO_INTERVAL_ADD, (a) => enclose({ n: a.n + a.d, d: a.d })), ["keepsIdentities", "keepsOperationsWithin"]],
    ["one more, for the product", withMap(RATIONAL_TO_INTERVAL_MUL, (a) => enclose({ n: a.n + a.d, d: a.d })), ["keepsOperationsWithin"]],
  ])("a wrong map fails: %s", (_, wrong, laws) => {
    expect(failuresOf(wrong)).toEqual(expect.arrayContaining([...laws]));
  });
});

describe("the texts of the numbers", () => {
  const CHARACTERS: readonly string[] = [..."0123456789-+/. e[],InfinityNaN\n"];

  /** This function changes one place of a text: it removes, repeats, adds or replaces a character. */
  const nearTexts = (text: string, draw: Random): readonly string[] => {
    const at = draw.int(0, text.length);
    const [before, after] = [text.slice(0, at), text.slice(at)];
    return [before + after.slice(1), before + after.slice(0, 1) + after, before + draw.pick(CHARACTERS) + after, before + draw.pick(CHARACTERS) + after.slice(1)];
  };

  it.each(allTypes)("$name: a text goes back with no change, and the decoder accepts no second text of a value", (type) => {
    const codec = type.codecs[0] as Codec<unknown>;
    const draw = random(11);
    let refused = 0;
    for (let i = 0; i < 500; i++) {
      const value: unknown = type.domain.sample(draw);
      const text = codec.encode.apply(value) as string;
      const back = codec.decode.apply(text);
      expect(back.tag === "ok" && type.domain.equals(back.value, value)).toBe(true);
      for (const near of nearTexts(text, draw)) {
        const decoded = codec.decode.apply(near);
        if (decoded.tag === "err") refused++;
        else if (codec.encode.apply(decoded.value) !== near || !type.domain.contains(decoded.value)) expect.fail(`${type.name} accepts ${JSON.stringify(near)}`);
      }
    }
    expect(refused).toBeGreaterThan(100);
  });
});
