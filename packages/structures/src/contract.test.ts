import { describe, expect, it } from "vitest";
import { random } from "@mark1russell7/rigor-generators";
import {
  BOOLEAN_LATTICE,
  BOOLEANS,
  INTEGER_ADD,
  INTEGER_LISTS,
  INTEGER_MUL,
  INTEGER_RING,
  INTEGER_SCALING,
  INTEGERS,
  LAWS,
  LEVELS,
  OPTIONAL_INTEGER,
  RATIONAL_ADD,
  RATIONAL_FIELD,
  RATIONAL_ORDER,
  UNIT,
  checkClaims,
  conforms,
  describe as describeStructure,
  holdsAt,
  homomorphism,
  integersMod,
  match,
  requiredLaws,
  residueMap,
  sharedLaws,
  sharedOperations,
  sum,
} from "./catalog-entry.ts";
import type { AnyStructure, Codec, Homomorphism, LawName, Level, Monad, StructureMap, TaggedSum } from "./catalog-entry.ts";

const CONTRACT_LEVELS: readonly Level[] = ["structure-map", "homomorphism", "codec", "action", "sum", "functor", "monad"];

/** This function gives the failing laws of the structure itself, without the laws of its parts. */
const failing = (structure: AnyStructure): readonly LawName[] =>
  checkClaims(structure)
    .filter((report) => report.failure !== null && report.path === structure.name)
    .map((report) => report.law);

const allFailures = (structure: AnyStructure): readonly string[] =>
  checkClaims(structure)
    .filter((report) => report.failure !== null)
    .map((report) => `${report.path}: ${report.law}`);

const integerText: Codec<bigint> = {
  level: "codec",
  name: "Z as text",
  carrier: INTEGERS,
  encode: { name: "text", symbol: "text", arity: 1, apply: (a) => `${a}` },
  decode: {
    name: "parse",
    symbol: "parse",
    arity: 1,
    apply: (json) => (typeof json === "string" && /^(?:0|-?[1-9]\d*)$/u.test(json) ? { tag: "ok", value: BigInt(json) } : { tag: "err", error: "not an integer" }),
  },
  foreign: ["", "-0", "01", "1.5", 1, null],
  claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
};

const embedding: Homomorphism<bigint, { readonly n: bigint; readonly d: bigint }> = homomorphism({
  name: "Z → Q",
  source: INTEGER_RING,
  target: RATIONAL_FIELD,
  apply: (n) => ({ n, d: 1n }),
  back: (a) => (a.d === 1n ? a.n : undefined),
});

/** The sizes of the integers are a map into the add, but the size of a sum is at most the sum of the sizes. */
const size: StructureMap<bigint, bigint> = {
  level: "structure-map",
  name: "size",
  carrier: INTEGERS,
  source: INTEGER_ADD,
  target: INTEGER_ADD,
  map: { name: "size", symbol: "|·|", arity: 1, apply: (a) => (a < 0n ? -a : a) },
  within: { name: "leq", symbol: "≤", arity: 2, apply: (a, b) => a <= b },
  claims: { mapClosed: true, keepsIdentities: true, keepsOperationsWithin: true },
  refuted: [
    { law: "keepsOperations", arguments: [1n, -1n], note: "the size of 1 + -1 is 0, and the sum of the sizes is 2" },
    { law: "keepsInverses", arguments: [1n], note: "the size of -1 is 1, and the negative of the size of 1 is -1" },
  ],
};

const orderMap = homomorphism({ name: "the same rational", source: RATIONAL_ORDER, target: RATIONAL_ORDER, apply: (a) => a });

const instances: readonly AnyStructure[] = [embedding, orderMap, residueMap(6n), size, integerText, INTEGER_SCALING, OPTIONAL_INTEGER, INTEGER_LISTS];

describe("each instance of the contract", () => {
  it.each(instances.map((structure) => [structure.name, structure] as const))("%s conforms and passes its laws", (_, structure) => {
    expect(conforms(structure)).toEqual([]);
    expect(allFailures(structure)).toEqual([]);
    for (const refuted of structure.refuted ?? []) expect(holdsAt(structure, refuted.law, refuted.arguments)).toBe(false);
  });

  it("each level has laws in the catalog, and each of its required laws has a planted break below", () => {
    for (const level of CONTRACT_LEVELS) expect(Object.values(LAWS).some((law) => law.level === level) || LEVELS[level].below.length > 0).toBe(true);
    const laws = new Set(Object.values(LAWS).filter((law) => CONTRACT_LEVELS.includes(law.level)).map((law) => law.name));
    expect([...new Set(breaks.map(([law]) => law))].sort()).toEqual([...laws].sort());
    for (const level of CONTRACT_LEVELS) for (const law of requiredLaws(level)) expect(laws).toContain(law);
  });
});

const { encode, decode } = integerText;
const lists: Monad<readonly bigint[], bigint> = INTEGER_LISTS;
const optional = OPTIONAL_INTEGER as TaggedSum<any>;

const brokenMonad = (change: Partial<Monad<readonly bigint[], bigint>>): AnyStructure => ({ ...lists, ...change });
const brokenEmbedding = (apply: (n: bigint) => { readonly n: bigint; readonly d: bigint }): AnyStructure => ({ ...embedding, map: { ...embedding.map, apply } });
const actingBy = (apply: (g: bigint, p: bigint) => bigint): Pick<typeof INTEGER_SCALING, "act"> => ({ act: { ...INTEGER_SCALING.act, apply } });

/** One break for each law: the law, and a structure that claims it and does not keep it. */
const breaks: readonly (readonly [LawName, AnyStructure])[] = [
  ["mapClosed", { ...residueMap(6n), map: { name: "id", symbol: "id", arity: 1, apply: (a) => a } }],
  ["keepsOperations", brokenEmbedding((n) => ({ n: n + 1n, d: 1n }))],
  ["keepsIdentities", brokenEmbedding((n) => ({ n: n + 1n, d: 1n }))],
  ["keepsInverses", brokenEmbedding((n) => ({ n: n * n, d: 1n }))],
  ["keepsOrder", { ...orderMap, claims: { mapClosed: true, keepsOrder: true }, map: { ...orderMap.map, apply: (a: { n: bigint; d: bigint }) => ({ n: -a.n, d: a.d }) } }],
  ["keepsOperationsWithin", { ...size, within: { name: "geq", symbol: "≥", arity: 2, apply: (a, b) => a >= b } }],
  ["injective", { ...residueMap(6n), back: { name: "back", symbol: "back", arity: 1, apply: (a) => a }, claims: { ...residueMap(6n).claims, injective: true } }],
  ["encodesToJson", { ...integerText, encode: { ...encode, apply: (a) => (a === 0n ? -0 : `${a}`) } }],
  ["decodesBack", { ...integerText, decode: { ...decode, apply: (json) => ({ tag: "ok", value: BigInt(Number(json)) }) } }],
  ["refusesForeign", { ...integerText, decode: { ...decode, apply: (json) => ({ tag: "ok", value: BigInt(json as string) }) } }],
  ["actionClosed", { ...INTEGER_SCALING, carrier: { ...INTEGERS, contains: (a) => a % 2n === 0n } }],
  ["actionIdentity", { ...INTEGER_SCALING, ...actingBy(() => 0n) }],
  ["actionAssociative", { ...INTEGER_SCALING, ...actingBy((g, p) => (g === 1n ? p : g * p + 1n)) }],
  ["actionDistributive", { ...INTEGER_SCALING, ...actingBy((g, p) => g + p), actor: INTEGER_ADD }],
  ["injectClosed", { ...optional, cases: { ...optional.cases, none: { carrier: UNIT, inject: () => ({ tag: "nothing", value: null }), project: () => null } } }],
  ["tagReads", { ...optional, tagOf: { ...optional.tagOf, apply: () => "some" } }],
  ["projectInjects", { ...optional, cases: { ...optional.cases, some: { ...optional.cases["some"]!, project: () => 0n } } }],
  ["injectProjects", { ...optional, cases: { none: optional.cases["none"]! } }],
  ["mapIdentity", brokenMonad({ map: { ...lists.map, apply: (list, f) => list.slice(1).map((a) => f(a)) } })],
  ["mapComposition", brokenMonad({ map: { ...lists.map, apply: (list, f) => list.map((a) => (f(0n) === 0n ? f(a) : f(f(a)))) } })],
  ["unitLeft", brokenMonad({ of: { ...lists.of, apply: (a) => [a, a] } })],
  ["unitRight", brokenMonad({ flatMap: { ...lists.flatMap, apply: (list, f) => list.slice(0, 2).flatMap((a) => f(a)) } })],
  ["flatMapAssociative", brokenMonad({ flatMap: { ...lists.flatMap, apply: (list, f) => (list.length > 1 ? list.toReversed() : list).flatMap((a) => f(a)) } })],
  ["mapAgrees", brokenMonad({ map: { ...lists.map, apply: (list, f) => list.map((a) => f(a)).toReversed() } })],
];

describe("a planted break of each law", () => {
  it.each(breaks)("%s fails", (law, structure) => {
    expect(structure.claims).toHaveProperty(law);
    expect(failing(structure)).toContain(law);
  });

  it("an action can claim less: the integers act on the integers by add, and this action does not distribute", () => {
    const { over: _, ...shift } = { ...INTEGER_SCALING, ...actingBy((g, p) => g + p), actor: INTEGER_ADD };
    const translation: AnyStructure = { ...shift, claims: { actionClosed: true, actionIdentity: true, actionAssociative: true } };
    expect(conforms(translation)).toEqual([]);
    expect(allFailures(translation)).toEqual([]);
  });

  it("the walk of a map reaches a wrong law of its target", () => {
    const wrong = { ...embedding, target: { ...RATIONAL_FIELD, additive: { ...RATIONAL_ADD, inverse: { ...RATIONAL_ADD.inverse, apply: (a: { n: bigint; d: bigint }) => a } } } } as AnyStructure;
    expect(allFailures(wrong)).toContain("Z → Q/target/additive: leftInverse");
  });
});

describe("the shared operations of two structures", () => {
  it("are in the same fields of the parts with the same carrier", () => {
    const shared = sharedOperations(INTEGER_RING, RATIONAL_FIELD);
    expect(shared.operations.map(([from, to]) => `${from.name} ${to.name}`)).toEqual(["add add", "mul mul"]);
    expect(shared.identities).toHaveLength(2);
    // The units of the field are a part with another carrier, and the integers have no units.
    expect(shared.inverses).toHaveLength(1);
    expect(shared.orders).toHaveLength(0);
    expect(sharedLaws(INTEGER_RING, RATIONAL_FIELD)).toEqual(["keepsOperations", "keepsIdentities", "keepsInverses"]);
    expect(sharedLaws(BOOLEAN_LATTICE, BOOLEAN_LATTICE)).toEqual(["keepsOperations", "keepsIdentities", "keepsOrder"]);
    expect(sharedLaws(INTEGER_MUL, INTEGER_RING)).toEqual([]);
  });
});

describe("conforms", () => {
  const problems = (structure: unknown): string => conforms(structure as AnyStructure).join("\n");

  it("wants a claim of each shared law from a homomorphism, and a claim or a refutation from another map", () => {
    const { keepsInverses: _, ...claims } = embedding.claims;
    expect(problems({ ...embedding, claims })).toBe("Z → Q: no claim of keepsInverses");
    expect(problems({ ...size, refuted: [] })).toContain("no claim and no refutation of keepsOperations");
  });

  it("finds a map with nothing to keep, and a claim about an operation that is not shared", () => {
    expect(problems({ ...embedding, source: INTEGER_MUL })).toContain("the source and the target share no operation");
    expect(problems({ ...embedding, claims: { ...embedding.claims, keepsOrder: true } })).toContain("share no operation for keepsOrder");
  });

  it("finds an optional field that a claim needs, and a list with no entry", () => {
    const { back: _, ...forgetful } = embedding;
    expect(problems(forgetful)).toContain("the law injective needs the field back");
    const { over: __, ...plain } = INTEGER_SCALING;
    expect(problems(plain)).toContain("the law actionDistributive needs the field over");
    expect(problems({ ...integerText, foreign: [] })).toContain("the field foreign is empty");
    expect(problems({ ...lists, arrows: [] })).toContain("the field arrows is empty");
    expect(problems({ ...optional, cases: {} })).toContain("the field cases is empty");
  });

  it("finds a level and a law that are not in the tables", () => {
    expect(problems({ ...integerText, level: "cipher" })).toBe("Z as text: there is no level cipher");
    expect(problems({ ...integerText, claims: { ...integerText.claims, isFast: true } })).toContain("there is no law isFast");
    expect(problems({ ...integerText, carrier: undefined })).toContain("no carrier");
  });
});

describe("a sum with a tag", () => {
  const answer = sum("answer", { yes: UNIT, no: UNIT, count: integersMod(3n).carrier });

  it("lists the members of a small finite sum, and the runner gets each of them", () => {
    expect(answer.carrier.elements).toHaveLength(5);
    expect(conforms(answer)).toEqual([]);
    const reports = checkClaims(answer);
    expect(reports.every((report) => report.exhaustive && report.cases === 5 && report.failure === null)).toBe(true);
    expect(OPTIONAL_INTEGER.carrier.elements).toBeUndefined();
  });

  it("does not confuse two cases with the same value", () => {
    expect(answer.carrier.equals({ tag: "yes", value: null }, { tag: "no", value: null })).toBe(false);
    expect(answer.carrier.contains({ tag: "toString", value: null } as never)).toBe(false);
    expect(answer.carrier.show({ tag: "count", value: 2n })).toBe("count(2)");
  });

  it("matches a member with the function of its case", () => {
    const text = (member: { readonly tag: "none"; readonly value: null } | { readonly tag: "some"; readonly value: bigint }): string =>
      match(member, { none: () => "nothing", some: (value) => `${value + 1n}` });
    expect(text({ tag: "none", value: null })).toBe("nothing");
    expect(text({ tag: "some", value: 4n })).toBe("5");
  });

  it("gives its cases in its description, and refuses an empty sum", () => {
    expect(describeStructure(OPTIONAL_INTEGER)).toMatchObject({ level: "sum", cases: { none: "1", some: "Z" } });
    expect(() => sum("nothing", {})).toThrow(RangeError);
  });

  it("samples each case", () => {
    const draw = random("sum samples");
    expect(new Set(Array.from({ length: 50 }, () => OPTIONAL_INTEGER.carrier.sample(draw).tag))).toEqual(new Set(["none", "some"]));
  });
});

describe("the sources of a law", () => {
  it("give each argument from its own carrier: a law of an action can be exhaustive over two small carriers", () => {
    const three = integersMod(3n);
    const action: AnyStructure = {
      level: "action",
      name: "B on Z/3",
      carrier: three.carrier,
      actor: { ...BOOLEAN_LATTICE.meet },
      act: { name: "keep", symbol: "•", arity: 2, apply: (g: boolean, p: bigint) => (g ? p : 0n) },
      over: three.additive,
      claims: { actionClosed: true, actionIdentity: true, actionAssociative: true, actionDistributive: true },
    };
    expect(conforms(action)).toEqual([]);
    expect(allFailures(action)).toEqual([]);
    const cases = Object.fromEntries(checkClaims(action).filter((report) => report.path === action.name).map((report) => [report.law, report.cases]));
    expect(cases).toEqual({ actionClosed: 6, actionIdentity: 3, actionAssociative: 12, actionDistributive: 18 });
    expect(BOOLEANS.elements).toHaveLength(2);
  });

  it("name each argument with its own text in a failure", () => {
    const wrong: AnyStructure = { ...lists, map: { ...lists.map, apply: (list: readonly bigint[], f: (a: bigint) => bigint) => list.map((a) => f(a)).toReversed() } };
    const report = checkClaims(wrong).find(({ law }) => law === "mapAgrees");
    expect(report?.failure?.[0]).toMatch(/^\[.*\]$/u);
    expect(["successor", "double"]).toContain(report?.failure?.[1]);
  });
});
