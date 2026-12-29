import { describe, expect, expectTypeOf, it } from "vitest";
import type { Rational } from "@mark1russell7/rational";
import { fromNumber } from "@mark1russell7/rational";
import {
  BOOLEAN_AND,
  BOOLEAN_JSON,
  BOOLEAN_LATTICE,
  BOOLEAN_RING,
  BOOLEAN_XOR,
  BOOLEANS,
  DOUBLE_ADD,
  DOUBLE_LATTICE,
  DOUBLES,
  INTEGER_ADD,
  INTEGER_LATTICE,
  INTEGER_TEXT,
  INTEGERS,
  RATIONAL_ADD,
  RATIONAL_FIELD,
  RATIONAL_LATTICE,
  RATIONAL_MIN,
  RATIONAL_MUL,
  RATIONAL_ORDER,
  RATIONAL_TEXT,
  READING,
  UNIT,
  UNIT_JSON,
  assertPackage,
  checkClaims,
  checkPackage,
  conforms,
  describe as describeStructure,
  match,
  primeField,
  product,
  record,
  recordType,
  sum,
  sumCodec,
} from "./catalog-entry.ts";
import type { AnyStructure, BoundedLattice, Codec, Commutative, Fields, FieldTypes, Group, Lattice, LawName, Lens, Magma, Monoid, Order, Ring, Semigroup, Tagged, TaggedSum, UnitalMagma } from "./catalog-entry.ts";

const failures = (structure: AnyStructure): readonly string[] =>
  checkClaims(structure)
    .filter((report) => report.failure !== null)
    .map((report) => `${report.path}: ${report.law}`);

const passes = (structure: AnyStructure): void => {
  expect(conforms(structure)).toEqual([]);
  expect(failures(structure)).toEqual([]);
};

const mod2 = primeField(2n);
const mod3 = primeField(3n);

const group = record("point", { x: RATIONAL_ADD, on: BOOLEAN_XOR });
const bounded = record("flags", { a: BOOLEAN_LATTICE, b: DOUBLE_LATTICE });
const ring = record("residues", { two: mod2, three: mod3 });
const json = record("row", { x: RATIONAL_TEXT, on: BOOLEAN_JSON });

describe("the level of a record", () => {
  const cases: readonly (readonly [string, AnyStructure, string])[] = [
    ["groups", group, "group"],
    ["a group and a monoid", record("r", { x: RATIONAL_ADD, y: BOOLEAN_AND }), "monoid"],
    ["a monoid and a semigroup", record("r", { x: RATIONAL_MUL, y: RATIONAL_MIN }), "semigroup"],
    ["a monoid and a unital magma", record("r", { x: RATIONAL_MUL, y: DOUBLE_ADD }), "unital-magma"],
    ["a semigroup and a unital magma", record("r", { x: RATIONAL_MIN, y: DOUBLE_ADD }), "magma"],
    ["fields", ring, "ring"],
    ["orders", record("r", { x: RATIONAL_ORDER, y: RATIONAL_LATTICE }), "order"],
    ["lattices", record("r", { x: RATIONAL_LATTICE, y: BOOLEAN_LATTICE }), "lattice"],
    ["bounded lattices", bounded, "bounded-lattice"],
    ["codecs", json, "codec"],
    ["one field", record("r", { only: INTEGER_ADD }), "group"],
    ["a record in a record", record("r", { point: group, n: INTEGER_ADD }), "group"],
  ];

  it.each(cases)("of %s conforms, and its claims hold", (_, structure, level) => {
    expect(structure.level).toBe(level);
    passes(structure);
  });

  it("is in the types too", () => {
    type R = { readonly x: Rational; readonly on: boolean };
    expectTypeOf(group).toExtend<Commutative<Group<R>>>();
    expectTypeOf(record("r", { x: RATIONAL_ADD, on: BOOLEAN_AND })).toExtend<Commutative<Monoid<R>>>();
    expectTypeOf(record("r", { x: RATIONAL_MIN, on: BOOLEAN_AND })).toExtend<Semigroup<R>>();
    expectTypeOf(record("r", { x: RATIONAL_MIN, on: DOUBLE_ADD })).toExtend<Magma<{ readonly x: Rational; readonly on: number }>>();
    expectTypeOf(record("r", { x: RATIONAL_MUL, on: DOUBLE_ADD })).toExtend<UnitalMagma<{ readonly x: Rational; readonly on: number }>>();
    expectTypeOf(record("r", { x: RATIONAL_FIELD, on: BOOLEAN_RING })).toExtend<Ring<R>>();
    expectTypeOf(record("r", { x: RATIONAL_ORDER, on: BOOLEAN_LATTICE })).toExtend<Order<R>>();
    expectTypeOf(record("r", { x: RATIONAL_LATTICE, on: BOOLEAN_LATTICE })).toExtend<Lattice<R>>();
    expectTypeOf(record("r", { x: BOOLEAN_LATTICE, on: BOOLEAN_LATTICE })).toExtend<BoundedLattice<{ readonly x: boolean; readonly on: boolean }>>();
    expectTypeOf(json).toEqualTypeOf<Codec<R>>();
  });

  it("with one field that has no inverse is no group, in the types and in the data", () => {
    const monoid = record("r", { x: RATIONAL_ADD, on: BOOLEAN_AND });
    // @ts-expect-error one field has no inverse, so the record has none
    expect(monoid.inverse).toBeUndefined();
    // @ts-expect-error a record is a group only when each field is a group
    const wrong: Group<{ readonly x: Rational; readonly on: boolean }> = monoid;
    expect(wrong.level).toBe("monoid");
    expect(group.inverse.apply({ x: fromNumber(2), on: true })).toEqual({ x: fromNumber(-2), on: true });

    const semigroup = record("r", { x: RATIONAL_MIN, on: BOOLEAN_AND });
    // @ts-expect-error one field has no identity
    expect(semigroup.identity).toBeUndefined();
    const lattice = record("r", { x: RATIONAL_LATTICE, on: BOOLEAN_LATTICE });
    // @ts-expect-error one field has no top
    expect(lattice.meet.identity).toBeUndefined();
    // @ts-expect-error a record of two fields is a ring: one zero side has no inverse
    expect(ring.units).toBeUndefined();
    // The min of the rationals is idempotent, and the add of the integers is not.
    expect(record("r", { x: RATIONAL_MIN, n: INTEGER_ADD }).claims.idempotent).toBeUndefined();
  });

  it("of fields that come from data has no known level in the types", () => {
    const fromData: Fields = { x: INTEGER_ADD };
    const structure = record("r", fromData);
    expectTypeOf(structure).toEqualTypeOf<AnyStructure>();
    // @ts-expect-error the levels of the fields are not known
    expect(structure.inverse).toBeDefined();
    // @ts-expect-error the compiler does not take the record for a group
    const wrong: Group<{ readonly x: bigint }> = structure;
    expect(wrong.level).toBe("group");
    const types: FieldTypes = { x: { domain: INTEGERS, structures: { add: INTEGER_ADD } } };
    expectTypeOf(recordType("r", types).structures["add"]).toEqualTypeOf<AnyStructure | undefined>();
  });

  it("refuses fields of two families, and a record with no field", () => {
    expectTypeOf(() => record("r", { x: RATIONAL_ORDER, y: RATIONAL_ADD })).returns.toEqualTypeOf<AnyStructure>();
    expect(() => record("r", { x: RATIONAL_ORDER, y: RATIONAL_ADD })).toThrow("no record r of x (order) and y (group)");
    expect(() => record("r", { x: RATIONAL_TEXT, y: RATIONAL_ADD })).toThrow(TypeError);
    expect(() => record("r", {})).toThrow(RangeError);
  });
});

describe("a record", () => {
  it("acts on each field, as the product acts on each side", () => {
    const pairs = product(mod2, mod3);
    for (const a of ring.carrier.elements ?? []) {
      for (const b of ring.carrier.elements ?? []) {
        const { two, three } = ring.additive.op.apply(a, b);
        expect([two, three]).toEqual(pairs.additive.op.apply([a.two, a.three], [b.two, b.three]));
      }
    }
    expect(ring.carrier.elements).toHaveLength(6);
    expect(Object.keys(ring.claims)).toEqual(Object.keys(pairs.claims));
  });

  it("is a member only with exactly its fields", () => {
    const { contains, show, equals } = group.carrier;
    const point = { x: fromNumber(1), on: true };
    expect(contains(point)).toBe(true);
    expect(equals(point, { ...point, on: false })).toBe(false);
    for (const strange of [{ x: point.x }, { ...point, more: 1 }, { x: point.x, no: true }, { ...point, on: 1 }, null, [], new (class { x = point.x; on = true; })()]) {
      expect(contains(strange as never)).toBe(false);
    }
    expect(show(point)).toBe("{x: 1, on: true}");
    expect(record("r", { "a b": INTEGER_ADD }).carrier.show({ "a b": 2n })).toBe('{"a b": 2}');
  });

  it("gives its fields in its description", () => {
    const description = describeStructure(group);
    expect(description).toMatchObject({ name: "point", level: "group", construction: { name: "record", inputs: { x: { name: "Q (+)" }, on: { name: "B (xor)" } } } });
    expect(JSON.parse(JSON.stringify(description))).toEqual(description);
  });

  it("shows a wrong operation of one field, in the field and in the record", () => {
    const wrong: Group<boolean> = { ...BOOLEAN_XOR, op: { ...BOOLEAN_XOR.op, apply: (a) => a } };
    expect(failures(record("point", { x: RATIONAL_ADD, on: wrong }))).toEqual(expect.arrayContaining(["point: commutative", "point/on: commutative"]));
  });
});

/** The names that each object of JavaScript has or treats in a special way. */
const HARD = ["__proto__", "constructor", "toString", "length", "a b"];
const hardFields = <S extends AnyStructure>(structure: S): Readonly<Record<string, S>> => Object.fromEntries(HARD.map((name) => [name, structure]));

describe("the JSON of a record", () => {
  it("goes back and forth with no change, and refuses each other form", () => {
    passes(json);
    expect(json.encode.apply({ x: { n: 1n, d: 2n }, on: true })).toEqual({ x: "1/2", on: true });
    const read = (value: unknown): unknown => json.decode.apply(value);
    expect(read({ on: false, x: "3" })).toEqual({ tag: "ok", value: { x: fromNumber(3), on: false } });
    expect(read({ x: "3" })).toEqual({ tag: "err", error: "the field on is missing" });
    expect(read({ x: "3", on: true, off: 1 })).toEqual({ tag: "err", error: "there is no field off: the fields are x, on" });
    expect(read([])).toEqual({ tag: "err", error: "not an object with the fields x, on" });
    expect(read({ x: "3", on: "true" })).toMatchObject({ tag: "err", error: expect.stringContaining("the field on: ") });
  });

  it("keeps the fields __proto__ and constructor", () => {
    const codec = record("hard", hardFields(INTEGER_TEXT));
    passes(codec);
    const value = Object.fromEntries(HARD.map((name, i) => [name, BigInt(i)]));
    const text = JSON.stringify(codec.encode.apply(value));
    expect(text).toBe('{"__proto__":"0","constructor":"1","toString":"2","length":"3","a b":"4"}');
    const back = codec.decode.apply(JSON.parse(text));
    expect(back.tag === "ok" && codec.carrier.equals(back.value, value) && Object.keys(back.value)).toEqual(HARD);
    expect(Object.getPrototypeOf(back.tag === "ok" && back.value)).toBe(Object.prototype);
    // An object with no own fields has these names too, but only from its prototype.
    expect(codec.decode.apply({}).tag).toBe("err");
    passes(record("hard", hardFields(INTEGER_ADD)));
  });
});

describe("the type of a record", () => {
  it("has each structure that all its fields have, and only these", () => {
    expect(Object.keys(READING.structures).sort()).toEqual(["json", "lattice"]);
    expectTypeOf<keyof typeof READING.structures>().toEqualTypeOf<"json" | "lattice">();
    // @ts-expect-error the field `final` has no add, so the record has no add
    expect(READING.structures.add).toBeUndefined();
    const merged = READING.structures.lattice.join.op.apply({ value: fromNumber(1), count: 5n, final: false }, { value: fromNumber(2), count: 3n, final: true });
    expect(merged).toEqual({ value: fromNumber(2), count: 5n, final: true });
    expect(READING.structures.json.encode.apply(merged)).toEqual({ value: "2", count: "5", final: true });
  });

  it("goes through the check of a type library, with its lenses, and can be a field", () => {
    const outer = recordType("log", { last: READING, open: { domain: BOOLEANS, structures: { lattice: BOOLEAN_LATTICE, json: BOOLEAN_JSON } } });
    const manifest = { name: "readings", exports: { "./structure": "./structure.ts" } };
    const form = { name: "Log", domain: outer.domain, codecs: [outer.structures.json], structures: [outer.structures.lattice, outer.lenses.last, outer.lenses.open], maps: [] };
    assertPackage(checkPackage(manifest, { TYPES: [form] }));
    expect(outer.structures.lattice.carrier).toBe(outer.domain);
    expectTypeOf(outer.lenses.last.get.apply).returns.toHaveProperty("count").toEqualTypeOf<bigint>();
  });

  it("refuses a structure with another carrier, and two families with one name", () => {
    expect(() => recordType("r", { x: { domain: BOOLEANS, structures: { add: INTEGER_ADD } } })).toThrow("the structure add of the field x has another carrier than its domain");
    const mixed = { x: { domain: INTEGERS, structures: { it: INTEGER_ADD } }, y: { domain: INTEGERS, structures: { it: INTEGER_LATTICE } } };
    expect(() => recordType("r", mixed)).toThrow(TypeError);
    expect(() => recordType("r", {})).toThrow(RangeError);
  });
});

describe("the lens of a field", () => {
  const { lenses } = READING;
  const reading = { value: fromNumber(1), count: 5n, final: false };

  it("reads and changes one field, and leaves the old record", () => {
    for (const lens of Object.values(lenses)) passes(lens);
    const changed = lenses.count.set.apply(reading, 6n);
    expect(changed).toEqual({ ...reading, count: 6n });
    expect(reading.count).toBe(5n);
    expect(lenses.count.get.apply(changed)).toBe(6n);
    // @ts-expect-error a count is not a text
    expect(READING.domain.contains(lenses.count.set.apply(reading, "6"))).toBe(false);
  });

  it("changes the field __proto__ and not the prototype", () => {
    const type = recordType("hard", Object.fromEntries(HARD.map((name) => [name, { domain: INTEGERS, structures: {} }])));
    for (const lens of Object.values(type.lenses)) passes(lens);
    const lens = Object.entries(type.lenses).find(([name]) => name === "__proto__")?.[1];
    const whole = Object.fromEntries(HARD.map((name) => [name, 0n]));
    const changed = lens?.set.apply(whole, 7n) ?? {};
    expect(Object.getOwnPropertyDescriptor(changed, "__proto__")?.value).toBe(7n);
    expect(Object.getPrototypeOf(changed)).toBe(Object.prototype);
  });

  it("claims nothing on doubles that does not hold: the equality of the field decides", () => {
    passes(recordType("r", { x: { domain: DOUBLES, structures: {} } }).lenses.x);
  });
});

const answers = { yes: UNIT, count: INTEGERS, ratio: RATIONAL_TEXT.carrier } as const;
type Answer = Tagged<typeof answers>;
const ANSWER: TaggedSum<Answer> = sum("answer", answers);
const ANSWER_JSON = sumCodec(ANSWER, { yes: UNIT_JSON, count: INTEGER_TEXT, ratio: RATIONAL_TEXT });

describe("a union with a tag", () => {
  const half: Answer = { tag: "ratio", value: { n: 1n, d: 2n } };

  it("has one function for each case, and the compiler refuses a missing case", () => {
    const text = (member: Answer): string => match(member, { yes: () => "yes", count: (n) => `${n + 1n}`, ratio: ({ n, d }) => `${n} of ${d}` });
    expect(text(half)).toBe("1 of 2");
    expect(text({ tag: "count", value: 1n })).toBe("2");
    // @ts-expect-error the case `ratio` has no function
    expect(() => match(half as Answer, { yes: () => 1, count: () => 2 })).toThrow('there is no case "ratio": the cases are yes, count');
    // @ts-expect-error there is no case `no`
    expect(match(half as Answer, { yes: () => 1, count: () => 2, ratio: () => 3, no: () => 4 })).toBe(3);
  });

  it("does not take a function of the prototype for a missing case", () => {
    const member = { tag: "constructor", value: "x" } as { readonly tag: "constructor"; readonly value: string };
    expect(() => match(member, {} as never)).toThrow(RangeError);
  });

  it("goes to JSON and back with no change, and refuses each other form", () => {
    passes(ANSWER_JSON);
    expect(ANSWER_JSON.encode.apply(half)).toEqual({ tag: "ratio", value: "1/2" });
    expect(ANSWER_JSON.decode.apply({ tag: "ratio", value: "1/2" })).toEqual({ tag: "ok", value: half });
    expect(ANSWER_JSON.decode.apply({ tag: "no", value: null })).toEqual({ tag: "err", error: 'there is no case "no": the cases are yes, count, ratio' });
    expect(ANSWER_JSON.decode.apply({ tag: "count", value: 3 })).toMatchObject({ tag: "err", error: expect.stringContaining("the case count: ") });
    expect(() => ANSWER_JSON.encode.apply({ tag: "no", value: null } as never)).toThrow(RangeError);
  });

  it("can have the cases __proto__ and constructor", () => {
    const cases = Object.fromEntries(HARD.map((name) => [name, INTEGERS]));
    const hard = sum("hard", cases);
    const codec = sumCodec(hard, Object.fromEntries(HARD.map((name) => [name, INTEGER_TEXT])));
    passes(hard);
    passes(codec);
    expect(codec.decode.apply({ tag: "valueOf", value: "1" }).tag).toBe("err");
  });

  it("refuses a codec that is missing, that is not of the case, or that has no case", () => {
    // @ts-expect-error the case `ratio` has no codec
    expect(() => sumCodec(ANSWER, { yes: UNIT_JSON, count: INTEGER_TEXT })).toThrow("the codecs of answer do not agree with the case ratio");
    // @ts-expect-error the values of `count` are integers
    expect(() => sumCodec(ANSWER, { yes: UNIT_JSON, count: BOOLEAN_JSON, ratio: RATIONAL_TEXT })).toThrow(TypeError);
    const more = { yes: UNIT_JSON, count: INTEGER_TEXT, ratio: RATIONAL_TEXT, no: UNIT_JSON };
    expect(() => sumCodec(ANSWER, more)).toThrow("the case no");
  });

  it("can be a field of a record, and a record can be a case", () => {
    const row = record("row", { id: INTEGER_TEXT, answer: ANSWER_JSON });
    passes(row);
    const either = sum("either", { row: row.carrier, none: UNIT });
    const codec = sumCodec(either, { row, none: UNIT_JSON });
    passes(codec);
    expect(codec.encode.apply({ tag: "row", value: { id: 1n, answer: half } })).toEqual({ tag: "row", value: { id: "1", answer: { tag: "ratio", value: "1/2" } } });
  });
});

/**
 * One planted fault for each law of a record, of a union and of a lens. Each entry has the law and a structure with one
 * wrong operation. The structure claims the law, and `checkClaims` must find the fault.
 */
type Residues = { readonly two: bigint; readonly three: bigint };
type Flags = { readonly a: boolean; readonly b: number };
type Row = { readonly x: Rational; readonly on: boolean };

/** This function gives the structure with some of its parts changed. */
const but = <S extends AnyStructure>(structure: S, change: Partial<S>): S => ({ ...structure, ...change });

const anyRing: Ring<Residues> = ring;
const add: Group<Residues> = anyRing.additive;
const addBy = (apply: (a: Residues, b: Residues) => Residues): AnyStructure => ({ ...add, op: { ...add.op, apply } });
const residue = (two: bigint, three: bigint): Residues => ({ two, three });
const times = (apply: (a: Residues, b: Residues) => Residues): AnyStructure => ({ ...anyRing, multiplicative: { ...anyRing.multiplicative, op: { ...anyRing.multiplicative.op, apply } } });
const flags: BoundedLattice<Flags> = bounded;
const under = (apply: (a: Flags, b: Flags) => boolean): AnyStructure => ({ ...flags, leq: { ...flags.leq, apply } });
const meetBy = (apply: (a: Flags, b: Flags) => Flags): AnyStructure => but(flags, { meet: { ...flags.meet, op: { ...flags.meet.op, apply } } });
const joinBy = (apply: (a: Flags, b: Flags) => Flags): AnyStructure => but(flags, { join: { ...flags.join, op: { ...flags.join.op, apply } } });
const row: Codec<Row> = json;
const count: Lens<any, bigint> = READING.lenses.count;
const setBy = (apply: (whole: any, part: bigint) => unknown): AnyStructure => ({ ...count, set: { ...count.set, apply } });
const cases = ANSWER.cases;

const faults: readonly (readonly [LawName, string, AnyStructure])[] = [
  ["closed", "the add does not reduce one field", addBy((a, b) => residue(a.two + b.two, (a.three + b.three) % 3n))],
  ["associative", "the op is a subtraction", addBy((a, b) => residue((a.two + b.two) % 2n, (a.three - b.three + 3n) % 3n))],
  ["commutative", "the op is a subtraction", addBy((a, b) => residue((a.two + b.two) % 2n, (a.three - b.three + 3n) % 3n))],
  ["idempotent", "the meet drops a field to the bottom", { ...flags.meet, op: { ...flags.meet.op, apply: (_a: Flags, b: Flags) => ({ ...b, a: false }) } }],
  ["leftIdentity", "the identity of one field is 1", but(add, { identity: { ...add.identity, value: residue(0n, 1n) } })],
  ["rightIdentity", "the op keeps one field of the second value", addBy((a, b) => residue((a.two + b.two) % 2n, b.three))],
  ["inverseClosed", "the inverse of one field is negative", but(add, { inverse: { ...add.inverse, apply: ({ two, three }) => residue(two, -three) } })],
  ["leftInverse", "the inverse leaves one field", but(add, { inverse: { ...add.inverse, apply: (a) => a } })],
  ["rightInverse", "the inverse leaves one field", but(add, { inverse: { ...add.inverse, apply: (a) => a } })],
  ["leftDistributive", "the product of one field adds 1", times((a, b) => residue(a.two * b.two, (a.three * b.three + 1n) % 3n))],
  ["rightDistributive", "the product of one field adds 1", times((a, b) => residue(a.two * b.two, (a.three * b.three + 1n) % 3n))],
  ["reflexive", "one field is strictly below", under((a, b) => (!a.a || b.a) && a.b < b.b)],
  ["antisymmetric", "the order reads one field only", under((a, b) => !a.a || b.a)],
  ["transitive", "one field is enough", under((a, b) => (!a.a && b.a) || a.b <= b.b)],
  ["meetAgrees", "the order of one field is reversed", under((a, b) => (!a.a || b.a) && a.b >= b.b)],
  ["joinAgrees", "the order of one field is reversed", under((a, b) => (!a.a || b.a) && a.b >= b.b)],
  ["meetAbsorbs", "the meet gives the second value", meetBy((_, b) => b)],
  ["joinAbsorbs", "the join gives the second value", joinBy((_, b) => b)],
  ["distributive", "the join gives the first value", joinBy((a, b) => (a.a === b.a ? a : flags.join.op.apply(a, b)))],
  ["encodesToJson", "one field stays a bigint", { ...row, encode: { ...row.encode, apply: ({ x, on }: Row) => ({ x: x.n as never, on }) } }],
  ["decodesBack", "one field is lost", { ...row, decode: { ...row.decode, apply: (value: unknown) => ({ tag: "ok", value: { ...(value as Row), x: fromNumber(0) } }) } }],
  ["refusesForeign", "the decoder ignores a field too many", { ...row, decode: { ...row.decode, apply: (value: any) => row.decode.apply({ x: value?.x, on: value?.on }) } }],
  ["encodesToJson", "a case of the union stays a bigint", { ...ANSWER_JSON, encode: { ...ANSWER_JSON.encode, apply: (member: Answer) => member as never } }],
  ["decodesBack", "the decoder gives each member the tag yes", { ...ANSWER_JSON, decode: { ...ANSWER_JSON.decode, apply: () => ({ tag: "ok", value: { tag: "yes", value: null } }) } }],
  ["refusesForeign", "the decoder reads the tag only", { ...ANSWER_JSON, decode: { ...ANSWER_JSON.decode, apply: (value: any) => (typeof value?.tag === "string" ? { tag: "ok", value } : { tag: "err", error: "" }) } }],
  ["injectClosed", "a case makes a member of no case", { ...ANSWER, cases: { ...cases, yes: { ...cases["yes"]!, inject: () => ({ tag: "no", value: null }) as never } } }],
  ["tagReads", "each member has the tag yes", { ...ANSWER, tagOf: { ...ANSWER.tagOf, apply: () => "yes" } }],
  ["projectInjects", "the way out of a case gives 0", { ...ANSWER, cases: { ...cases, count: { ...cases["count"]!, project: () => 0n } } }],
  ["injectProjects", "one case is not in the union", { ...ANSWER, cases: { yes: cases["yes"]!, count: cases["count"]! } }],
  ["setClosed", "the change writes a text", setBy((whole, part) => ({ ...whole, count: `${part}` }))],
  ["getOfSet", "the change does nothing", setBy((whole) => whole)],
  ["setOfGet", "the change turns a different field", setBy((whole, part) => ({ ...whole, count: part, final: !whole.final }))],
  ["setOfSet", "the change turns a different field", setBy((whole, part) => ({ ...whole, count: part, final: !whole.final }))],
];

describe("a planted fault", () => {
  it.each(faults)("in the law %s fails: %s", (law, _, structure) => {
    const found = checkClaims(structure).filter((report) => report.failure !== null);
    expect(found.map((report) => report.law)).toContain(law);
  });

  it("is there for each law that a record, a union and a lens claim", () => {
    const right: readonly AnyStructure[] = [ring, bounded, json, ANSWER, ANSWER_JSON, count];
    const claimed = new Set(right.flatMap((structure) => checkClaims(structure).filter((report) => !/\/(?:two|three|a|b|x|on)(?:\/|$)/u.test(report.path)).map((report) => report.law)));
    expect([...new Set(faults.map(([law]) => law))].sort()).toEqual([...claimed].sort());
    // The count is in the roadmap. A fault that goes away changes it.
    expect(faults).toHaveLength(33);
  });
});
