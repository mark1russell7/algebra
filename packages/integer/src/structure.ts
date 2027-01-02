// @mark1russell7/integer/structure: the integers as data: the domain, the text, the add group, the product monoid, the ring and the lattice.
/**
 * The entry `/structure` of the package: the type of the integers in the form of a type library. The objects are plain
 * data, and this file imports no package. They have the types of `@mark1russell7/structures/catalog`, which reads them.
 *
 * @packageDocumentation
 */

/** The seeded draws that a sampler reads. A `Random` of `@mark1russell7/rigor-generators` has these methods. */
export interface Draw {
  /** This function gives `true` with the probability `p`. */
  chance(p: number): boolean;
  /** This function gives one value of a list. */
  pick<T>(values: readonly T[]): T;
  /** This function gives an integer from `min` to `max`. */
  int(min: number, max: number): number;
}

/**
 * The result of a decoder: a value, or the reason of a refusal. It has the form of `Result<T, string>` of
 * `@mark1russell7/optional`. This is its one declaration, and `@mark1russell7/structures/catalog`
 * exports it from here.
 */
export type Decoded<T> = { readonly tag: "ok"; readonly value: T } | { readonly tag: "err"; readonly error: string };

const EDGES: readonly bigint[] = [0n, 1n, -1n, 2n, -2n];

/** The bounds of the draws of the samplers of the integers and of the rationals: a small, a middle and a large one. */
export const SAMPLE_BOUNDS: readonly number[] = [2 ** 4, 2 ** 16, 2 ** 31];

/** The canonical text of an integer: no plus sign, no zero in front, and no negative zero. */
const CANONICAL = /^(?:0|-?[1-9]\d*)$/u;

/** The domain of the integers. A sample is an edge value, or a product of two integers of up to 31 bits. */
export const INTEGERS = {
  name: "Z",
  description: "the integers over bigint",
  exact: true,
  equals: (a: bigint, b: bigint): boolean => a === b,
  contains: (a: bigint): boolean => typeof a === "bigint",
  sample: (random: Draw): bigint => {
    if (random.chance(0.15)) return random.pick(EDGES);
    const bound = random.pick(SAMPLE_BOUNDS);
    return BigInt(random.int(-bound, bound)) * BigInt(random.int(1, bound));
  },
  show: (a: bigint): string => `${a}`,
} as const;

/** The integers as decimal texts, because JSON has no `bigint`. Each integer has one text, and the decoder refuses each other text. */
export const INTEGER_TEXT = {
  level: "codec",
  name: "Z as text",
  carrier: INTEGERS as typeof INTEGERS,
  encode: { name: "encode", symbol: "encode", arity: 1, apply: (a: bigint): string => `${a}` },
  decode: {
    name: "decode",
    symbol: "decode",
    arity: 1,
    apply: (json: unknown): Decoded<bigint> =>
      typeof json === "string" && CANONICAL.test(json)
        ? { tag: "ok", value: BigInt(json) }
        : { tag: "err", error: "an integer is a decimal text with no plus sign and no zero in front" },
  },
  foreign: ["", "-", "-0", "+1", "01", " 1", "1\n", "1n", "1.0", "1e3", "0x10", 1, null],
  claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
} as const;

/** The commutative group of the integers under add. */
export const INTEGER_ADD = {
  level: "group",
  name: "Z (+)",
  carrier: INTEGERS as typeof INTEGERS,
  op: { name: "add", symbol: "+", arity: 2, apply: (a: bigint, b: bigint): bigint => a + b },
  identity: { name: "zero", symbol: "0", arity: 0, value: 0n },
  inverse: { name: "neg", symbol: "-", arity: 1, apply: (a: bigint): bigint => -a },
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

/** The commutative monoid of the integers under multiplication. */
export const INTEGER_MUL = {
  level: "monoid",
  name: "Z (×)",
  carrier: INTEGERS as typeof INTEGERS,
  op: { name: "mul", symbol: "×", arity: 2, apply: (a: bigint, b: bigint): bigint => a * b },
  identity: { name: "one", symbol: "1", arity: 0, value: 1n },
  claims: { closed: true, associative: true, commutative: true, leftIdentity: true, rightIdentity: true },
} as const;

/** The ring of the integers. It has no zero divisors. */
export const INTEGER_RING = {
  level: "ring",
  name: "Z",
  carrier: INTEGERS as typeof INTEGERS,
  additive: INTEGER_ADD as typeof INTEGER_ADD,
  multiplicative: INTEGER_MUL as typeof INTEGER_MUL,
  claims: { leftDistributive: true, rightDistributive: true, noZeroDivisors: true },
} as const;

/** The integers under the least of two values. It has no identity, because the integers have no top. */
export const INTEGER_MIN = {
  level: "semigroup",
  name: "Z (min)",
  carrier: INTEGERS as typeof INTEGERS,
  op: { name: "min", symbol: "∧", arity: 2, apply: (a: bigint, b: bigint): bigint => (a <= b ? a : b) },
  claims: { closed: true, associative: true, commutative: true, idempotent: true },
} as const;

/** The integers under the greatest of two values. It has no identity, because the integers have no bottom. */
export const INTEGER_MAX = {
  level: "semigroup",
  name: "Z (max)",
  carrier: INTEGERS as typeof INTEGERS,
  op: { name: "max", symbol: "∨", arity: 2, apply: (a: bigint, b: bigint): bigint => (a >= b ? a : b) },
  claims: { closed: true, associative: true, commutative: true, idempotent: true },
} as const;

/** The lattice of the integers under min and max, with their total order. It has no top and no bottom. */
export const INTEGER_LATTICE = {
  level: "lattice",
  name: "Z (min, max)",
  carrier: INTEGERS as typeof INTEGERS,
  leq: { name: "leq", symbol: "≤", arity: 2, apply: (a: bigint, b: bigint): boolean => a <= b },
  meet: INTEGER_MIN as typeof INTEGER_MIN,
  join: INTEGER_MAX as typeof INTEGER_MAX,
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

/** The types of this library. The function `checkPackage` of `@mark1russell7/structures/catalog` reads this list. */
export const TYPES = [
  {
    name: "bigint",
    domain: INTEGERS as typeof INTEGERS,
    codecs: [INTEGER_TEXT as typeof INTEGER_TEXT],
    structures: [INTEGER_RING as typeof INTEGER_RING, INTEGER_LATTICE as typeof INTEGER_LATTICE],
    maps: [],
  },
] as const;
