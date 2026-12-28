// @mark1russell7/rational/structure: the rationals as data: the domain, the text, the field, the lattice and the maps from the integers.
/**
 * The entry `/structure` of the package: the type of the rationals in the form of a type library. The objects are plain
 * data. They have the types of `@mark1russell7/structures/catalog`, which reads them.
 *
 * @packageDocumentation
 */
import { type Decoded, type Draw, INTEGER_LATTICE, INTEGER_RING, INTEGERS } from "@mark1russell7/integer/structure";
import { ONE, ZERO, add, compare, equals, inverse, mul, neg, rational, toString } from "./rational.ts";
import type { Rational } from "./rational.ts";

const EDGES: readonly Rational[] = [ZERO, ONE, neg(ONE), rational(1n, 2n), rational(-1n, 3n)];

const BOUNDS: readonly number[] = [2 ** 4, 2 ** 16, 2 ** 31];

/** This function draws a rational: an edge value, or a quotient of integers of up to 62 bits. */
const sampleRational = (random: Draw): Rational => {
  if (random.chance(0.15)) return random.pick(EDGES);
  const bound = random.pick(BOUNDS);
  const numerator = BigInt(random.int(-bound, bound)) * BigInt(random.int(1, bound));
  return rational(numerator, BigInt(random.int(1, bound)));
};

/** This function draws a rational that is not zero. */
const sampleUnit = (random: Draw): Rational => {
  for (;;) {
    const value = sampleRational(random);
    if (value.n !== 0n) return value;
  }
};

const isRational = (a: Rational): boolean => a.d > 0n && equals(rational(a.n, a.d), a);

/** The domain of the rationals. */
export const RATIONALS = {
  name: "Q",
  description: "the rationals over bigint, in lowest terms",
  exact: true,
  equals: equals as typeof equals,
  contains: isRational as (a: Rational) => boolean,
  sample: sampleRational as (random: Draw) => Rational,
  show: toString as typeof toString,
} as const;

/** The domain of the rationals that are not zero. */
export const NONZERO_RATIONALS = {
  name: "Q*",
  description: "the values of Q without 0",
  exact: true,
  equals: equals as typeof equals,
  contains: (a: Rational): boolean => isRational(a) && a.n !== 0n,
  sample: sampleUnit as (random: Draw) => Rational,
  show: toString as typeof toString,
} as const;

/** The parts of the text of a rational: a decimal integer, then a slash and a positive integer. */
const QUOTIENT = /^(-?\d+)(?:\/(\d+))?$/u;

/** This function reads the text that `toString` gives. It accepts a text only when `toString` gives the same text again. */
const read = (text: string): Rational | undefined => {
  const [, n, d = "1"] = QUOTIENT.exec(text) ?? [];
  if (n === undefined || BigInt(d) === 0n) return undefined;
  const value = rational(BigInt(n), BigInt(d));
  return toString(value) === text ? value : undefined;
};

/** The rationals as texts: `"n/d"` in lowest terms, or `"n"` for an integer. Each rational has one text, and the decoder refuses each other text. */
export const RATIONAL_TEXT = {
  level: "codec",
  name: "Q as text",
  carrier: RATIONALS as typeof RATIONALS,
  encode: { name: "encode", symbol: "encode", arity: 1, apply: toString as typeof toString },
  decode: {
    name: "decode",
    symbol: "decode",
    arity: 1,
    apply: (json: unknown): Decoded<Rational> => {
      const value = typeof json === "string" ? read(json) : undefined;
      return value === undefined ? { tag: "err", error: "a rational is a text n/d in lowest terms, or the text n of an integer" } : { tag: "ok", value };
    },
  },
  foreign: ["", "/", "1/", "/2", "2/4", "3/1", "0/5", "1/0", "1/-2", "-0", "+1/2", "01/2", "1/02", " 1/2", "1/2\n", "1 / 2", "0.5", "1/2/3", 0.5, null],
  claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
} as const;

/** The commutative group of the rationals under add. */
export const RATIONAL_ADD = {
  level: "group",
  name: "Q (+)",
  carrier: RATIONALS as typeof RATIONALS,
  op: { name: "add", symbol: "+", arity: 2, apply: add as typeof add },
  identity: { name: "zero", symbol: "0", arity: 0, value: ZERO as Rational },
  inverse: { name: "neg", symbol: "-", arity: 1, apply: neg as typeof neg },
  claims: {
    closed: true,
    associative: true,
    commutative: true,
    leftIdentity: true,
    rightIdentity: true,
    inverseClosed: true,
    leftInverse: true,
    rightInverse: true,
  },
} as const;

/** The commutative monoid of the rationals under multiplication. */
export const RATIONAL_MUL = {
  level: "monoid",
  name: "Q (×)",
  carrier: RATIONALS as typeof RATIONALS,
  op: { name: "mul", symbol: "×", arity: 2, apply: mul as typeof mul },
  identity: { name: "one", symbol: "1", arity: 0, value: ONE as Rational },
  claims: { closed: true, associative: true, commutative: true, leftIdentity: true, rightIdentity: true },
} as const;

/** The commutative group of the rationals that are not zero, under multiplication. */
export const RATIONAL_UNITS = {
  level: "group",
  name: "Q* (×)",
  carrier: NONZERO_RATIONALS as typeof NONZERO_RATIONALS,
  op: { name: "mul", symbol: "×", arity: 2, apply: mul as typeof mul },
  identity: { name: "one", symbol: "1", arity: 0, value: ONE as Rational },
  inverse: { name: "inverse", symbol: "⁻¹", arity: 1, apply: inverse as typeof inverse },
  claims: {
    closed: true,
    associative: true,
    commutative: true,
    leftIdentity: true,
    rightIdentity: true,
    inverseClosed: true,
    leftInverse: true,
    rightInverse: true,
  },
} as const;

/** The field of the rationals. */
export const RATIONAL_FIELD = {
  level: "field",
  name: "Q",
  carrier: RATIONALS as typeof RATIONALS,
  additive: RATIONAL_ADD as typeof RATIONAL_ADD,
  multiplicative: RATIONAL_MUL as typeof RATIONAL_MUL,
  units: RATIONAL_UNITS as typeof RATIONAL_UNITS,
  claims: { leftDistributive: true, rightDistributive: true, nontrivial: true, unitsAreNonzero: true, unitsAgree: true },
} as const;

/** The rationals under the least of two values. It has no identity, because the rationals have no top. */
export const RATIONAL_MIN = {
  level: "semigroup",
  name: "Q (min)",
  carrier: RATIONALS as typeof RATIONALS,
  op: { name: "min", symbol: "∧", arity: 2, apply: (a: Rational, b: Rational): Rational => (compare(a, b) <= 0 ? a : b) },
  claims: { closed: true, associative: true, commutative: true, idempotent: true },
} as const;

/** The rationals under the greatest of two values. It has no identity, because the rationals have no bottom. */
export const RATIONAL_MAX = {
  level: "semigroup",
  name: "Q (max)",
  carrier: RATIONALS as typeof RATIONALS,
  op: { name: "max", symbol: "∨", arity: 2, apply: (a: Rational, b: Rational): Rational => (compare(a, b) >= 0 ? a : b) },
  claims: { closed: true, associative: true, commutative: true, idempotent: true },
} as const;

/** The total order of the rationals. */
export const RATIONAL_ORDER = {
  level: "order",
  name: "Q (≤)",
  carrier: RATIONALS as typeof RATIONALS,
  leq: { name: "leq", symbol: "≤", arity: 2, apply: (a: Rational, b: Rational): boolean => compare(a, b) <= 0 },
  claims: { reflexive: true, antisymmetric: true, transitive: true, total: true },
} as const;

/** The lattice of the rationals under min and max. It has no top and no bottom. */
export const RATIONAL_LATTICE = {
  level: "lattice",
  name: "Q (min, max)",
  carrier: RATIONALS as typeof RATIONALS,
  leq: { name: "leq", symbol: "≤", arity: 2, apply: (a: Rational, b: Rational): boolean => compare(a, b) <= 0 },
  meet: RATIONAL_MIN as typeof RATIONAL_MIN,
  join: RATIONAL_MAX as typeof RATIONAL_MAX,
  claims: {
    reflexive: true,
    antisymmetric: true,
    transitive: true,
    total: true,
    meetAgrees: true,
    joinAgrees: true,
    meetAbsorbs: true,
    joinAbsorbs: true,
    distributive: true,
  },
} as const;

/** The way back of an integer. A rational that is not an integer has none. */
const wholeOf = (a: Rational): bigint | undefined => (a.d === 1n ? a.n : undefined);

/** The map from the integers to the rationals. It keeps the add, the product and their identities, and it has no loss. */
export const INTEGER_TO_RATIONAL = {
  level: "homomorphism",
  name: "Z → Q",
  carrier: INTEGERS as typeof INTEGERS,
  source: INTEGER_RING as typeof INTEGER_RING,
  target: RATIONAL_FIELD as typeof RATIONAL_FIELD,
  map: { name: "over one", symbol: "·/1", arity: 1, apply: (a: bigint): Rational => rational(a) },
  back: { name: "numerator", symbol: "n", arity: 1, apply: wholeOf as (a: Rational) => bigint | undefined },
  claims: { mapClosed: true, keepsOperations: true, keepsIdentities: true, keepsInverses: true, injective: true },
} as const;

/** The same map on the two lattices. It keeps the order, the min and the max. */
export const INTEGER_TO_RATIONAL_ORDER = {
  level: "homomorphism",
  name: "Z (≤) → Q (≤)",
  carrier: INTEGERS as typeof INTEGERS,
  source: INTEGER_LATTICE as typeof INTEGER_LATTICE,
  target: RATIONAL_LATTICE as typeof RATIONAL_LATTICE,
  map: { name: "over one", symbol: "·/1", arity: 1, apply: (a: bigint): Rational => rational(a) },
  back: { name: "numerator", symbol: "n", arity: 1, apply: wholeOf as (a: Rational) => bigint | undefined },
  claims: { mapClosed: true, keepsOperations: true, keepsOrder: true, injective: true },
} as const;

/** The types of this library. The function `checkPackage` of `@mark1russell7/structures/catalog` reads this list. */
export const TYPES = [
  {
    name: "Rational",
    domain: RATIONALS as typeof RATIONALS,
    codecs: [RATIONAL_TEXT as typeof RATIONAL_TEXT],
    structures: [RATIONAL_FIELD as typeof RATIONAL_FIELD, RATIONAL_LATTICE as typeof RATIONAL_LATTICE],
    maps: [INTEGER_TO_RATIONAL as typeof INTEGER_TO_RATIONAL, INTEGER_TO_RATIONAL_ORDER as typeof INTEGER_TO_RATIONAL_ORDER],
  },
] as const;
