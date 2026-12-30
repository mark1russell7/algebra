import { describe, expect, expectTypeOf, it } from "vitest";
import {
  BOOLEAN_ALGEBRA,
  BOOLEAN_AND,
  BOOLEAN_CHOICE,
  BOOLEAN_LATTICE,
  BOOLEAN_NOT,
  BOOLEAN_OR,
  BOOLEANS,
  checkClaims,
  choice,
  conforms,
  finiteSet,
  product,
  RATIONAL_LATTICE,
  record,
  SIZE,
} from "./catalog-entry.ts";
import type { AnyStructure, BooleanAlgebra, BoundedLattice, Choice, LawName, ValueOf } from "./catalog-entry.ts";

const failures = (structure: AnyStructure): readonly string[] =>
  checkClaims(structure)
    .filter((report) => report.failure !== null)
    .map((report) => `${report.path}: ${report.law}`);

const passes = (structure: AnyStructure): void => {
  expect(conforms(structure)).toEqual([]);
  expect(failures(structure)).toEqual([]);
};

describe("a finite set from a list of names", () => {
  it("has an equality, an order, a next value and a value before", () => {
    passes(SIZE);
    const { carrier, leq, meet, join, next, previous } = SIZE;
    expect(carrier.elements).toEqual(["small", "medium", "large"]);
    expect(carrier.equals("small", "small")).toBe(true);
    expect(carrier.equals("small", "large")).toBe(false);
    // The order is the order of the list, not the order of the texts.
    expect(leq.apply("small", "large")).toBe(true);
    expect(leq.apply("large", "small")).toBe(false);
    expect(meet.op.apply("large", "medium")).toBe("medium");
    expect(join.op.apply("large", "medium")).toBe("large");
    expect(carrier.elements.map((size) => next.apply(size))).toEqual(["medium", "large", undefined]);
    expect(carrier.elements.map((size) => previous.apply(size))).toEqual([undefined, "small", "medium"]);
  });

  it("has the union of its names as its type", () => {
    expectTypeOf<ValueOf<typeof SIZE>>().toEqualTypeOf<"small" | "medium" | "large">();
    expectTypeOf(choice("side", ["left", "right"])).toEqualTypeOf<Choice<"left" | "right">>();
    // @ts-expect-error `huge` is not a name of the list
    expect(() => SIZE.next.apply("huge")).toThrow('"huge" is not a name of size: small, medium, large');
  });

  it("gives an error with the list of the names for a wrong name", () => {
    const read = (name: unknown): unknown => SIZE.names.decode.apply(name);
    expect(read("medium")).toEqual({ tag: "ok", value: "medium" });
    expect(read("huge")).toEqual({ tag: "err", error: '"huge" is not a name of size: small, medium, large' });
    for (const wrong of ["Small", "small ", "", "constructor", "__proto__", 0, null, undefined, ["small"]]) {
      expect(read(wrong)).toMatchObject({ tag: "err", error: expect.stringContaining("is not a name of size: small, medium, large") });
    }
    const huge = "huge" as "small";
    const { leq, meet, join, previous, names, carrier } = SIZE;
    for (const use of [() => leq.apply("small", huge), () => meet.op.apply(huge, "small"), () => join.op.apply("small", huge), () => previous.apply(huge), () => names.encode.apply(huge), () => carrier.show(huge)]) {
      expect(use).toThrow(RangeError);
    }
  });

  it("refuses an empty list, and a name or a value that is there two times", () => {
    expect(() => choice("none", [])).toThrow("the finite set none has no name");
    expect(() => choice("side", ["left", "right", "left"])).toThrow('the finite set side has the name "left" two times');
    expect(() => finiteSet("bit", [["off", 0n], ["on", 0n]])).toThrow("the finite set bit has the value 0 two times");
  });

  it("holds its laws with one name, with hard names, and with 12 names", () => {
    passes(choice("one", ["only"]));
    passes(choice("hard", ["__proto__", "constructor", "", " ", "A", "a"]));
    passes(choice("month", ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]));
    passes(finiteSet("bit", [["off", 0n], ["on", 1n]]));
    // 300 values have more pairs than the count of samples, so the runner draws random values.
    const large = choice("large", Array.from({ length: 300 }, (_, at) => `n${at}`));
    expect(checkClaims(large).find((report) => report.law === "antisymmetric")?.exhaustive).toBe(false);
    passes(large);
  });

  it("can be a field of a record: the record has a lattice, and no next value", () => {
    const order = record("order", { size: SIZE, gift: BOOLEAN_LATTICE });
    expect(order.level).toBe("bounded-lattice");
    passes(order);
    passes(record("two", { a: SIZE, b: BOOLEAN_CHOICE }));
    // @ts-expect-error the pairs of two lists have no one next value
    expect(order.next).toBeUndefined();
    passes(record("row", { size: SIZE.names, side: choice("side", ["left", "right"]).names }));
  });
});

describe("the booleans", () => {
  it("are a finite set, and its first and second value are the and and the or", () => {
    passes(BOOLEAN_CHOICE);
    expect(BOOLEAN_CHOICE.carrier).toBe(BOOLEANS);
    const plain = finiteSet("truth", [["false", false], ["true", true]]);
    for (const a of [false, true]) {
      for (const b of [false, true]) {
        expect(BOOLEAN_AND.op.apply(a, b)).toBe(plain.meet.op.apply(a, b));
        expect(BOOLEAN_OR.op.apply(a, b)).toBe(plain.join.op.apply(a, b));
        expect(BOOLEAN_LATTICE.leq.apply(a, b)).toBe(plain.leq.apply(a, b));
      }
    }
    expect(BOOLEAN_CHOICE.next.apply(false)).toBe(true);
    expect(BOOLEAN_CHOICE.next.apply(true)).toBeUndefined();
    expect(BOOLEAN_CHOICE.names.decode.apply("yes")).toEqual({ tag: "err", error: '"yes" is not a name of B: false, true' });
  });

  it("are a boolean algebra with and, or and not, and the two laws of De Morgan follow", () => {
    passes(BOOLEAN_ALGEBRA);
    expect([false, true].map(BOOLEAN_NOT.apply)).toEqual([true, false]);
    for (const a of [false, true]) {
      for (const b of [false, true]) {
        expect(BOOLEAN_NOT.apply(a && b)).toBe(BOOLEAN_OR.op.apply(BOOLEAN_NOT.apply(a), BOOLEAN_NOT.apply(b)));
        expect(BOOLEAN_NOT.apply(a || b)).toBe(BOOLEAN_AND.op.apply(BOOLEAN_NOT.apply(a), BOOLEAN_NOT.apply(b)));
      }
    }
  });

  it("give a record of booleans a not, and a record with one rational none", () => {
    const flags = record("flags", { read: BOOLEAN_ALGEBRA, write: BOOLEAN_ALGEBRA });
    expectTypeOf(flags).toExtend<BooleanAlgebra<{ readonly read: boolean; readonly write: boolean }>>();
    passes(flags);
    expect(flags.complement.apply({ read: true, write: false })).toEqual({ read: false, write: true });
    const pair = product(BOOLEAN_ALGEBRA, BOOLEAN_ALGEBRA);
    passes(pair);
    expect(pair.complement.apply([true, false])).toEqual([false, true]);
    const mixed = record("mixed", { read: BOOLEAN_ALGEBRA, size: RATIONAL_LATTICE });
    // @ts-expect-error the rationals have no complement
    expect(mixed.complement).toBeUndefined();
    passes(mixed);
    expectTypeOf(record("m", { read: BOOLEAN_ALGEBRA, size: SIZE })).toExtend<BoundedLattice<{ readonly read: boolean; readonly size: "small" | "medium" | "large" }>>();
  });
});

type Size = ValueOf<typeof SIZE>;
/** This function gives the structure with some of its parts changed. */
const but = <S extends AnyStructure>(structure: S, change: Partial<S>): S => ({ ...structure, ...change });
const sizes = SIZE.carrier.elements;
const at = (size: Size): number => sizes.indexOf(size);
const under = (apply: (a: Size, b: Size) => boolean): AnyStructure => but(SIZE, { leq: { ...SIZE.leq, apply } });
const meetBy = (apply: (a: Size, b: Size) => Size): AnyStructure => but(SIZE, { meet: { ...SIZE.meet, op: { ...SIZE.meet.op, apply } } });
const joinBy = (apply: (a: Size, b: Size) => Size): AnyStructure => but(SIZE, { join: { ...SIZE.join, op: { ...SIZE.join.op, apply } } });
const notBy = (apply: (a: boolean) => boolean): AnyStructure => but(BOOLEAN_ALGEBRA, { complement: { ...BOOLEAN_NOT, apply } });
/** Rock, paper and scissors: each one is below the next one of the circle. */
const circle = (a: Size, b: Size): Size => (a === b || (at(a) + 1) % 3 === at(b) ? a : b);

/**
 * One planted fault for each law of a finite set and of the booleans. Each entry has the law and a structure with one
 * wrong operation. The structure claims the law, and `checkClaims` must find the fault.
 */
const faults: readonly (readonly [LawName, string, AnyStructure])[] = [
  ["closed", "the first of two sizes is a name of no size", meetBy((a, b) => (a === b ? a : ("tiny" as Size)))],
  ["associative", "the first of two sizes is the winner of a circle", meetBy(circle)],
  ["commutative", "the first of two sizes is the left one", meetBy((a) => a)],
  ["idempotent", "the first of two sizes is always small", meetBy(() => "small")],
  ["leftIdentity", "the top is the first size", but(SIZE, { meet: { ...SIZE.meet, identity: { ...SIZE.meet.identity, value: "small" } } })],
  ["rightIdentity", "the bottom is the last size", but(SIZE, { join: { ...SIZE.join, identity: { ...SIZE.join.identity, value: "large" } } })],
  ["reflexive", "a size is strictly before", under((a, b) => at(a) < at(b))],
  ["antisymmetric", "each size is before each other size", under(() => true)],
  ["transitive", "a size is before the next one of a circle", under((a, b) => circle(a, b) === a)],
  ["total", "a size is only before itself", under((a, b) => a === b)],
  ["meetAgrees", "the order is reversed", under((a, b) => at(a) >= at(b))],
  ["joinAgrees", "the order is reversed", under((a, b) => at(a) >= at(b))],
  ["meetAbsorbs", "the first of two sizes is the second", meetBy(SIZE.join.op.apply)],
  ["joinAbsorbs", "the second of two sizes is the first", joinBy(SIZE.meet.op.apply)],
  ["distributive", "the second of two sizes is the winner of a circle", joinBy(circle)],
  ["nextCovers", "the next size leaves out one size", but(SIZE, { next: { ...SIZE.next, apply: (a) => sizes[at(a) + 2] } })],
  ["nextCovers", "the next size of the last one is the first one", but(SIZE, { next: { ...SIZE.next, apply: (a) => sizes[(at(a) + 1) % 3] } })],
  ["previousCovers", "the size before is the size after", but(SIZE, { previous: SIZE.next })],
  ["previousCovers", "no size has a size before", but(SIZE, { previous: { ...SIZE.previous, apply: () => undefined } })],
  ["encodesToJson", "the name of a size is a symbol", but(SIZE, { names: { ...SIZE.names, encode: { ...SIZE.names.encode, apply: (a) => Symbol(a) as never } } })],
  ["decodesBack", "each name is the name of the first size", but(SIZE, { names: { ...SIZE.names, decode: { ...SIZE.names.decode, apply: () => ({ tag: "ok", value: "small" }) } } })],
  ["refusesForeign", "a name in upper case is a name", but(SIZE, { names: { ...SIZE.names, decode: { ...SIZE.names.decode, apply: (name) => SIZE.names.decode.apply(typeof name === "string" ? name.toLowerCase() : name) } } })],
  ["complementClosed", "the not gives a number", notBy((a) => (a ? 0 : 1) as never)],
  ["complementMeets", "the not is always true", notBy(() => true)],
  ["complementJoins", "the not is always false", notBy(() => false)],
];

describe("a planted fault", () => {
  it.each(faults)("in the law %s fails: %s", (law, _, structure) => {
    const found = checkClaims(structure).filter((report) => report.failure !== null);
    expect(found.map((report) => report.law)).toContain(law);
  });

  it("is there for each law that a finite set and the booleans claim", () => {
    const claimed = new Set([SIZE, BOOLEAN_CHOICE, BOOLEAN_ALGEBRA].flatMap((structure) => checkClaims(structure).map((report) => report.law)));
    expect([...new Set(faults.map(([law]) => law))].sort()).toEqual([...claimed].sort());
    // The count is in the roadmap. A fault that goes away changes it.
    expect(faults).toHaveLength(25);
  });
});
