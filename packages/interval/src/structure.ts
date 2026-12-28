// @mark1russell7/interval/structure: the intervals as data: the domains, the text, the sum, the product, the two lattices and the maps from the rationals.
/**
 * The entry `/structure` of the package: the type of the intervals in the form of a type library. The objects are plain
 * data. They have the types of `@mark1russell7/structures/catalog`, which reads them. The sum and the product round
 * outward, so they are not associative, and they state that.
 *
 * @packageDocumentation
 */
import type { Decoded, Draw } from "@mark1russell7/integer/structure";
import { type Rational, compare, fromFloat, rational, toNumber } from "@mark1russell7/rational";
import { RATIONAL_ADD, RATIONAL_LATTICE, RATIONAL_MUL, RATIONALS } from "@mark1russell7/rational/structure";
import { type Interval, WHOLE, add, max, min, mul, nextDown, nextUp } from "./interval.ts";

const EDGES: readonly number[] = [0, 1, -1, 0.1, 0.2, 0.3, Number.EPSILON, Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE];

/** The ranges of the exponents of the samples: moderate values, and each size of a double. */
const EXPONENTS: readonly (readonly [number, number])[] = [
  [-60, -40],
  [-1074, 971],
];

/** This function draws a finite float: an edge value, or an integer of up to 53 bits times a power of two. */
const sampleFloat = (random: Draw): number => {
  if (random.chance(0.3)) return random.pick(EDGES);
  const [low, high] = random.pick(EXPONENTS);
  return random.int(-(2 ** 52), 2 ** 52) * 2 ** random.int(low, high) + 0;
};

/** This function draws an interval with a point in it. A small part of the samples has an infinite end. */
const samplePoints = (random: Draw): readonly [number, number] => {
  const a = sampleFloat(random);
  const b = random.chance(0.2) ? a : sampleFloat(random);
  return [random.chance(0.05) ? -Infinity : Math.min(a, b), random.chance(0.05) ? Infinity : Math.max(a, b)];
};

const sampleInterval = (random: Draw): Interval => (random.chance(0.05) ? null : samplePoints(random));

const sameInterval = (x: Interval, y: Interval): boolean => (x === null || y === null ? x === y : x[0] === y[0] && x[1] === y[1]);

const isNumber = (value: unknown): boolean => typeof value === "number" && !Number.isNaN(value);

/** This function tells if a value is an interval with a real point in it. The two ends are in order, and no end excludes each real. */
const hasPoints = (x: Interval): boolean =>
  Array.isArray(x) && x.length === 2 && isNumber(x[0]) && isNumber(x[1]) && x[0] <= x[1] && x[0] !== Infinity && x[1] !== -Infinity;

/** This function gives the text of an interval. The two zeros have one text, because they are one real. */
const intervalText = (x: Interval): string => (x === null ? "empty" : `[${x[0]}, ${x[1]}]`);

/** The domain of the intervals, with the empty interval `null`. The ends `0` and `-0` are equal. */
export const INTERVALS = {
  name: "intervals",
  description: "the closed intervals of reals with double ends, and the empty interval",
  exact: true,
  equals: sameInterval as (x: Interval, y: Interval) => boolean,
  contains: (x: Interval): boolean => x === null || hasPoints(x),
  sample: sampleInterval as (random: Draw) => Interval,
  show: intervalText as (x: Interval) => string,
} as const;

/** The domain of the intervals without the empty interval. */
export const NONEMPTY_INTERVALS = {
  name: "intervals with a point",
  description: "the closed intervals of reals with double ends, without the empty interval",
  exact: true,
  equals: sameInterval as (x: Interval, y: Interval) => boolean,
  contains: hasPoints as (x: Interval) => boolean,
  sample: samplePoints as (random: Draw) => Interval,
  show: intervalText as (x: Interval) => string,
} as const;

const TWO_ENDS = /^\[(\S+), (\S+)\]$/u;

/** This function reads the text that `intervalText` gives. It accepts a text only when `intervalText` gives the same text again. */
const read = (text: string): Interval | undefined => {
  if (text === "empty") return null;
  const [, low, high] = TWO_ENDS.exec(text) ?? [];
  if (low === undefined || high === undefined) return undefined;
  const value: Interval = [Number(low), Number(high)];
  return hasPoints(value) && intervalText(value) === text ? value : undefined;
};

/** The intervals as texts: `"[low, high]"`, or `"empty"`. JavaScript prints each double with a text that reads back as the same double. */
export const INTERVAL_TEXT = {
  level: "codec",
  name: "intervals as text",
  carrier: INTERVALS as typeof INTERVALS,
  encode: { name: "encode", symbol: "encode", arity: 1, apply: intervalText as (x: Interval) => string },
  decode: {
    name: "decode",
    symbol: "decode",
    arity: 1,
    apply: (json: unknown): Decoded<Interval> => {
      const value = typeof json === "string" ? read(json) : undefined;
      return value === undefined ? { tag: "err", error: "an interval is the text [low, high] with low at most high, or the text empty" } : { tag: "ok", value };
    },
  },
  foreign: [
    "",
    "[]",
    "[1]",
    "[2, 1]",
    "[1,2]",
    "[1, 2",
    "[1.0, 2]",
    "[-0, 1]",
    "[0x1, 2]",
    "[NaN, 1]",
    "[1, NaN]",
    "[Infinity, Infinity]",
    "[-Infinity, -Infinity]",
    "[0.1, 0.30000000000000001]",
    " empty",
    "[1, 2]\n",
    1,
    null,
  ],
  claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
} as const;

/** The intervals under the outward sum. The rounding depends on the order of the steps, so the sum is not associative. */
export const INTERVAL_ADD = {
  level: "unital-magma",
  name: "intervals (+)",
  carrier: INTERVALS as typeof INTERVALS,
  op: { name: "add", symbol: "+", arity: 2, apply: add as typeof add },
  identity: { name: "zero", symbol: "[0, 0]", arity: 0, value: [0, 0] as Interval },
  claims: { closed: true, commutative: true, leftIdentity: true, rightIdentity: true },
  refuted: [
    {
      law: "associative",
      arguments: [
        [0.1, 0.1],
        [0.2, 0.2],
        [0.3, 0.3],
      ],
      note: "(0.1 + 0.2) + 0.3 is [0.6, 0.6000000000000001], and 0.1 + (0.2 + 0.3) is [0.5999999999999999, 0.6000000000000001]",
    },
  ],
} as const;

/** The intervals under the outward product. It has no identity: near the smallest doubles, the product with `[1, 1]` is wider. */
export const INTERVAL_MUL = {
  level: "magma",
  name: "intervals (×)",
  carrier: INTERVALS as typeof INTERVALS,
  op: { name: "mul", symbol: "×", arity: 2, apply: mul as typeof mul },
  claims: { closed: true, commutative: true },
  refuted: [
    {
      law: "associative",
      arguments: [
        [0.1, 0.1],
        [0.2, 0.2],
        [0.3, 0.3],
      ],
      note: "the two orders of the steps round the ends in different places",
    },
  ],
} as const;

/** This function tells if each point of `x` is a point of `y`. */
const isSubinterval = (x: Interval, y: Interval): boolean => x === null || (y !== null && y[0] <= x[0] && x[1] <= y[1]);

/** The intersection of two intervals. It is exact. */
export const INTERVAL_MEET = {
  level: "monoid",
  name: "intervals (∩)",
  carrier: INTERVALS as typeof INTERVALS,
  op: {
    name: "intersection",
    symbol: "∩",
    arity: 2,
    apply: (x: Interval, y: Interval): Interval => {
      if (x === null || y === null) return null;
      const both: Interval = [Math.max(x[0], y[0]), Math.min(x[1], y[1])];
      return both[0] <= both[1] ? both : null;
    },
  },
  identity: { name: "whole line", symbol: "⊤", arity: 0, value: WHOLE as Interval },
  claims: { closed: true, associative: true, commutative: true, idempotent: true, leftIdentity: true, rightIdentity: true },
} as const;

/** The hull of two intervals: the smallest interval that contains both. It is exact. */
export const INTERVAL_JOIN = {
  level: "monoid",
  name: "intervals (hull)",
  carrier: INTERVALS as typeof INTERVALS,
  op: {
    name: "hull",
    symbol: "⊔",
    arity: 2,
    apply: (x: Interval, y: Interval): Interval => (x === null ? y : y === null ? x : [Math.min(x[0], y[0]), Math.max(x[1], y[1])]),
  },
  identity: { name: "empty", symbol: "⊥", arity: 0, value: null as Interval },
  claims: { closed: true, associative: true, commutative: true, idempotent: true, leftIdentity: true, rightIdentity: true },
} as const;

/** The bounded lattice of the inclusion. The hull of two separate intervals also contains the points between them, so the lattice is not distributive. */
export const INTERVAL_INCLUSION = {
  level: "bounded-lattice",
  name: "intervals (⊑)",
  carrier: INTERVALS as typeof INTERVALS,
  leq: { name: "inside", symbol: "⊑", arity: 2, apply: isSubinterval as (x: Interval, y: Interval) => boolean },
  meet: INTERVAL_MEET as typeof INTERVAL_MEET,
  join: INTERVAL_JOIN as typeof INTERVAL_JOIN,
  claims: {
    reflexive: true,
    antisymmetric: true,
    transitive: true,
    meetAgrees: true,
    joinAgrees: true,
    meetAbsorbs: true,
    joinAbsorbs: true,
  },
  refuted: [
    {
      law: "total",
      arguments: [
        [1, 2],
        [3, 4],
      ],
      note: "neither interval is inside the other interval",
    },
    {
      law: "distributive",
      arguments: [
        [1, 2],
        [0, 0],
        [3, 3],
      ],
      note: "the hull of [0, 0] and [3, 3] contains [1, 2], and each of them has no point of [1, 2]",
    },
  ],
} as const;

/** The intervals with a point, under the least of two points. */
export const INTERVAL_MIN = {
  level: "semigroup",
  name: "intervals (min)",
  carrier: NONEMPTY_INTERVALS as typeof NONEMPTY_INTERVALS,
  op: { name: "min", symbol: "∧", arity: 2, apply: min as typeof min },
  claims: { closed: true, associative: true, commutative: true, idempotent: true },
} as const;

/** The intervals with a point, under the greatest of two points. */
export const INTERVAL_MAX = {
  level: "semigroup",
  name: "intervals (max)",
  carrier: NONEMPTY_INTERVALS as typeof NONEMPTY_INTERVALS,
  op: { name: "max", symbol: "∨", arity: 2, apply: max as typeof max },
  claims: { closed: true, associative: true, commutative: true, idempotent: true },
} as const;

/** The lattice of the intervals with a point, by the order of the two ends. The order of the rationals goes to this order. It is not total. */
export const INTERVAL_LATTICE = {
  level: "lattice",
  name: "intervals (≤)",
  carrier: NONEMPTY_INTERVALS as typeof NONEMPTY_INTERVALS,
  leq: {
    name: "leq",
    symbol: "≤",
    arity: 2,
    apply: (x: Interval, y: Interval): boolean => x !== null && y !== null && x[0] <= y[0] && x[1] <= y[1],
  },
  meet: INTERVAL_MIN as typeof INTERVAL_MIN,
  join: INTERVAL_MAX as typeof INTERVAL_MAX,
  claims: {
    reflexive: true,
    antisymmetric: true,
    transitive: true,
    meetAgrees: true,
    joinAgrees: true,
    meetAbsorbs: true,
    joinAbsorbs: true,
    distributive: true,
  },
  refuted: [
    {
      law: "total",
      arguments: [
        [0, 3],
        [1, 2],
      ],
      note: "the low end of [0, 3] is less, and its high end is more",
    },
  ],
} as const;

/**
 * This function gives the smallest interval with double ends that contains a rational. A rational that is a double gives
 * a point. Each other rational gives two adjacent doubles. A value past the largest double gives an infinite end.
 *
 * @param value - The rational.
 */
export const enclose = (value: Rational): Interval => {
  // the add of 0 makes a negative zero positive
  const nearest = toNumber(value) + 0;
  if (nearest === Infinity) return [Number.MAX_VALUE, Infinity];
  if (nearest === -Infinity) return [-Infinity, -Number.MAX_VALUE];
  const side = compare(fromFloat(nearest), value);
  return [side > 0 ? nextDown(nearest) : nearest, side < 0 ? nextUp(nearest) : nearest];
};

/** The order map from the rationals to the intervals. It keeps the order, the min and the max. */
export const RATIONAL_TO_INTERVAL = {
  level: "homomorphism",
  name: "Q (≤) → intervals",
  carrier: RATIONALS as typeof RATIONALS,
  source: RATIONAL_LATTICE as typeof RATIONAL_LATTICE,
  target: INTERVAL_LATTICE as typeof INTERVAL_LATTICE,
  map: { name: "enclose", symbol: "[·]", arity: 1, apply: enclose as (value: Rational) => Interval },
  claims: { mapClosed: true, keepsOperations: true, keepsOrder: true },
} as const;

/** The sum map from the rationals to the intervals. The interval of a sum is inside the sum of the intervals. The two are not equal, because the ends round. */
export const RATIONAL_TO_INTERVAL_ADD = {
  level: "structure-map",
  name: "Q (+) → intervals",
  carrier: RATIONALS as typeof RATIONALS,
  source: RATIONAL_ADD as typeof RATIONAL_ADD,
  target: INTERVAL_ADD as typeof INTERVAL_ADD,
  map: { name: "enclose", symbol: "[·]", arity: 1, apply: enclose as (value: Rational) => Interval },
  within: { name: "inside", symbol: "⊑", arity: 2, apply: isSubinterval as (x: Interval, y: Interval) => boolean },
  claims: { mapClosed: true, keepsIdentities: true, keepsOperationsWithin: true },
  refuted: [{ law: "keepsOperations", arguments: [rational(1n, 3n) as Rational, rational(2n, 3n) as Rational], note: "1/3 + 2/3 is the point 1, and the sum of the two intervals is wider" }],
} as const;

/** The product map from the rationals to the intervals. The interval of a product is inside the product of the intervals. */
export const RATIONAL_TO_INTERVAL_MUL = {
  level: "structure-map",
  name: "Q (×) → intervals",
  carrier: RATIONALS as typeof RATIONALS,
  source: RATIONAL_MUL as typeof RATIONAL_MUL,
  target: INTERVAL_MUL as typeof INTERVAL_MUL,
  map: { name: "enclose", symbol: "[·]", arity: 1, apply: enclose as (value: Rational) => Interval },
  within: { name: "inside", symbol: "⊑", arity: 2, apply: isSubinterval as (x: Interval, y: Interval) => boolean },
  claims: { mapClosed: true, keepsOperationsWithin: true },
  refuted: [{ law: "keepsOperations", arguments: [rational(1n, 3n) as Rational, rational(3n) as Rational], note: "1/3 × 3 is the point 1, and the product of the two intervals is wider" }],
} as const;

/** The types of this library. The function `checkPackage` of `@mark1russell7/structures/catalog` reads this list. */
export const TYPES = [
  {
    name: "Interval",
    domain: INTERVALS as typeof INTERVALS,
    codecs: [INTERVAL_TEXT as typeof INTERVAL_TEXT],
    structures: [
      INTERVAL_ADD as typeof INTERVAL_ADD,
      INTERVAL_MUL as typeof INTERVAL_MUL,
      INTERVAL_INCLUSION as typeof INTERVAL_INCLUSION,
      INTERVAL_LATTICE as typeof INTERVAL_LATTICE,
    ],
    maps: [
      RATIONAL_TO_INTERVAL as typeof RATIONAL_TO_INTERVAL,
      RATIONAL_TO_INTERVAL_ADD as typeof RATIONAL_TO_INTERVAL_ADD,
      RATIONAL_TO_INTERVAL_MUL as typeof RATIONAL_TO_INTERVAL_MUL,
    ],
  },
] as const;
