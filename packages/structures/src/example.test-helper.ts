import type { Carrier, Codec, Commutative, Group, Homomorphism, TypeForm } from "@mark1russell7/structures/catalog";

/** An hour of a day: an integer from 0 to 23. */
export type Hour = number;

const isResidue = (value: unknown, size: number): value is number => Number.isInteger(value) && !Object.is(value, -0) && (value as number) >= 0 && (value as number) < size;

/** The integers from 0 to `size - 1`. The runner examines each tuple of a small list, and samples of a larger list. */
const residues = (name: string, size: number): Carrier<number> => ({
  name,
  description: `the integers from 0 to ${size - 1}`,
  exact: true,
  equals: (a, b) => a === b,
  contains: (a) => isResidue(a, size),
  sample: (random) => random.int(0, size - 1),
  show: (a) => `${a}`,
  elements: Array.from({ length: size }, (_, i) => i),
});

/** The add on a clock face. */
const clock = (name: string, carrier: Carrier<number>, size: number): Commutative<Group<number>> => ({
  level: "group",
  name,
  carrier,
  op: { name: "add", symbol: "+", arity: 2, apply: (a, b) => (a + b) % size },
  identity: { name: "zero", symbol: "0", arity: 0, value: 0 },
  inverse: { name: "neg", symbol: "-", arity: 1, apply: (a) => (size - a) % size },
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
});

/** The domain of the hours. */
export const HOURS: Carrier<Hour> = residues("hours", 24);

/** The hours under add. 23 + 2 is 1. */
export const HOUR_ADD: Commutative<Group<Hour>> = clock("hours (+)", HOURS, 24);

/** The face of a clock with 12 hours, under add. */
export const FACE_ADD: Commutative<Group<number>> = clock("face (+)", residues("face", 12), 12);

/** An hour as a JSON number. The decoder refuses each other value. */
export const HOUR_JSON: Codec<Hour> = {
  level: "codec",
  name: "hours as numbers",
  carrier: HOURS,
  encode: { name: "encode", symbol: "encode", arity: 1, apply: (a) => a },
  decode: {
    name: "decode",
    symbol: "decode",
    arity: 1,
    apply: (json) => (isResidue(json, 24) ? { tag: "ok", value: json } : { tag: "err", error: "an hour is an integer from 0 to 23" }),
  },
  foreign: [24, -1, 1.5, "7", null],
  claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
};

/** The hour that a clock face shows. The map keeps the add. It has a loss, so it does not claim `injective`. */
export const HOUR_TO_FACE: Homomorphism<Hour, number> = {
  level: "homomorphism",
  name: "hours → face",
  carrier: HOURS,
  source: HOUR_ADD,
  target: FACE_ADD,
  map: { name: "face", symbol: "mod 12", arity: 1, apply: (a) => a % 12 },
  claims: { mapClosed: true, keepsOperations: true, keepsIdentities: true, keepsInverses: true },
};

/** The types of this library. The check of a package reads this list. */
export const TYPES: readonly TypeForm<Hour>[] = [{ name: "Hour", domain: HOURS, codecs: [HOUR_JSON], structures: [HOUR_ADD], maps: [HOUR_TO_FACE] }];
