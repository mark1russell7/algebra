/**
 * The records with named fields: a product with a name for each part. A record gets each structure that all its fields
 * have, and only these. The types tell the same, so the compiler refuses the inverse of a record when one field has none.
 *
 * @packageDocumentation
 */
import type { Rational } from "@mark1russell7/rational";
import { random } from "@mark1russell7/rigor-generators";
import { BOOLEAN_JSON, BOOLEAN_LATTICE, BOOLEANS } from "./booleans.ts";
import { isPlain } from "./equality.ts";
import { actOnParts, carrierOfParts } from "./factors.ts";
import type { Shape } from "./factors.ts";
import { INTEGER_ADD, INTEGER_LATTICE, INTEGER_TEXT, INTEGERS } from "./integers.ts";
import { CODEC_CLAIMS, decoded, refused } from "./json.ts";
import { RATIONAL_ADD, RATIONAL_LATTICE, RATIONAL_TEXT, RATIONALS } from "./rationals.ts";
import type {
  AnyStructure,
  BooleanAlgebra,
  BoundedLattice,
  Carrier,
  Codec,
  Commutative,
  CommutativeRing,
  Decoded,
  Group,
  Json,
  Lattice,
  Lens,
  Magma,
  Monoid,
  Order,
  Ring,
  Semigroup,
  UnitalMagma,
} from "./structure.ts";

/** One structure for each field of a record, by the name of the field. */
export type Fields = Readonly<Record<string, AnyStructure>>;

/** The type of the values of a structure. */
export type ValueOf<S> = S extends { readonly carrier: Carrier<infer T> } ? T : never;

/** The type of a record: each field has a value of its structure. */
export type RecordOf<F extends Fields> = { readonly [K in keyof F]: ValueOf<F[K]> };

/** This type is `Yes` when each structure of `F` is assignable to `S`, and `No` when one is not. */
type WhenAll<F extends Fields, S, Yes, No> = [F[keyof F]] extends [S] ? Yes : No;

interface CommutativeClaim {
  readonly claims: { readonly commutative: true };
}

interface IdempotentClaim {
  readonly claims: { readonly idempotent: true };
}

type OneOperationOf<F extends Fields, R> = WhenAll<
  F,
  Group<any>,
  Group<R>,
  WhenAll<F, Monoid<any>, Monoid<R>, WhenAll<F, Semigroup<any>, Semigroup<R>, WhenAll<F, UnitalMagma<any>, UnitalMagma<R>, Magma<R>>>>
> &
  WhenAll<F, CommutativeClaim, CommutativeClaim, unknown> &
  WhenAll<F, IdempotentClaim, IdempotentClaim, unknown>;

type OrderOf<F extends Fields, R> = WhenAll<
  F,
  BooleanAlgebra<any>,
  BooleanAlgebra<R>,
  WhenAll<F, BoundedLattice<any>, BoundedLattice<R>, WhenAll<F, Lattice<any>, Lattice<R>, Order<R>>>
>;

type RingOf<F extends Fields, R> = WhenAll<F, CommutativeRing<any>, CommutativeRing<R>, Ring<R>>;

/**
 * The structure of a record: the highest level that each field has. The type is `AnyStructure` when the types of the
 * fields do not tell one family, for example for fields that come from data. The compiler then refuses each operation.
 */
export type RecordStructure<F extends Fields> = [keyof F] extends [never]
  ? AnyStructure
  : WhenAll<
      F,
      Order<any>,
      OrderOf<F, RecordOf<F>>,
      WhenAll<
        F,
        Ring<any>,
        RingOf<F, RecordOf<F>>,
        WhenAll<F, Codec<any>, Codec<RecordOf<F>>, WhenAll<F, Magma<any>, OneOperationOf<F, RecordOf<F>>, AnyStructure>>
      >
    >;

/** A name that needs no quotes in the text of a record. */
const PLAIN_NAME = /^[A-Za-z_$][\w$]*$/u;

const showKey = (key: string): string => (PLAIN_NAME.test(key) ? key : JSON.stringify(key));

/**
 * `Object.fromEntries` and `Object.hasOwn` make a field with the name `__proto__` or `constructor` a field like each
 * other field. An assignment to `__proto__` changes the prototype and makes no field.
 */
const shapeOf = (keys: readonly string[]): Shape => {
  const show = (texts: readonly string[]): string => `{${keys.map((key, at) => `${showKey(key)}: ${texts[at]}`).join(", ")}}`;
  return {
    named: show,
    shown: show,
    read: (value, at) => value[keys[at] as string],
    build: (parts) => Object.fromEntries(keys.map((key, at) => [key, parts[at]])),
    fits: (value) => isPlain(value) && Reflect.ownKeys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key)),
  };
};

const recordCarrier = (name: string, fields: readonly (readonly [string, Carrier<any>])[]): Carrier<any> => {
  if (fields.length === 0) throw new RangeError(`the record ${name} has no field`);
  const description = `the records with the fields ${fields.map(([key, carrier]) => `${showKey(key)} (${carrier.name})`).join(", ")}`;
  return carrierOfParts(
    shapeOf(fields.map(([key]) => key)),
    fields.map(([, carrier]) => carrier),
    name,
    description,
  );
};

const decodeWithCodecs = (fields: readonly (readonly [string, Codec<any>])[], shape: Shape): ((json: unknown) => Decoded<any>) => {
  const names = fields.map(([key]) => showKey(key)).join(", ");
  const known = new Set(fields.map(([key]) => key));
  return (json) => {
    if (!isPlain(json)) return refused(`not an object with the fields ${names}`);
    const unknown = Object.keys(json).find((key) => !known.has(key));
    if (unknown !== undefined) return refused(`there is no field ${showKey(unknown)}: the fields are ${names}`);
    const parts: unknown[] = [];
    for (const [key, codec] of fields) {
      if (!Object.hasOwn(json, key)) return refused(`the field ${showKey(key)} is missing`);
      const part = codec.decode.apply(json[key]);
      if (part.tag === "err") return refused(`the field ${showKey(key)}: ${part.error}`);
      parts.push(part.value);
    }
    return decoded(shape.build(parts));
  };
};

/**
 * This function gives the values that the codec of a record refuses. Each one has one fault: a field too few, a field
 * too many, or one field with a value that its codec refuses.
 */
const foreignRecords = (fields: readonly (readonly [string, Codec<any>])[]): readonly unknown[] => {
  const draw = random("the foreign values of a record");
  const good = fields.map(([key, codec]): readonly [string, unknown] => [key, codec.encode.apply(codec.carrier.sample(draw))]);
  const unused = `${fields.map(([key]) => key).join("")}?`;
  return [
    null,
    [],
    "",
    Object.fromEntries([...good, [unused, null]]),
    ...good.map((_, at) => Object.fromEntries(good.toSpliced(at, 1))),
    ...fields.flatMap(([key, codec], at) => codec.foreign.map((value) => Object.fromEntries(good.toSpliced(at, 1, [key, value])))),
  ];
};

const recordCodec = (name: string, fields: readonly (readonly [string, Codec<any>])[], shape: Shape, carrier: Carrier<any>): Codec<any> => ({
  level: "codec",
  name,
  carrier,
  encode: {
    name: "encode",
    symbol: "encode",
    arity: 1,
    apply: (value) => shape.build(fields.map(([, codec], at) => codec.encode.apply(shape.read(value, at)))) as Json,
  },
  decode: { name: "decode", symbol: "decode", arity: 1, apply: decodeWithCodecs(fields, shape) },
  foreign: foreignRecords(fields),
  claims: CODEC_CLAIMS,
});

const isCodec = (entry: readonly [string, AnyStructure]): entry is readonly [string, Codec<any>] => entry[1].level === "codec";

const recordWith = (name: string, fields: Fields, carrier: Carrier<any>): AnyStructure => {
  const entries: readonly (readonly [string, AnyStructure])[] = Object.entries(fields);
  const shape = shapeOf(entries.map(([key]) => key));
  const structures = entries.map(([, structure]) => structure);
  const result: AnyStructure | undefined = entries.every(isCodec) ? recordCodec(name, entries, shape, carrier) : actOnParts(shape, structures, carrier);
  if (result === undefined) {
    throw new TypeError(`no record ${name} of ${entries.map(([key, structure]) => `${showKey(key)} (${structure.level})`).join(" and ")}`);
  }
  return { ...result, name, construction: { name: "record", inputs: fields } };
};

/**
 * This function gives the structure of the records with one structure for each field. Each operation acts on each field.
 * The result has the highest level that all fields have, and it claims the laws that all fields claim and that a product
 * preserves. Codecs give the codec of the record: a JSON object with one entry for each field.
 *
 * @param name - The name of the record.
 * @param fields - The structure of each field.
 * @returns The structure, as data. Its construction has the fields, so `checkClaims` tests the fields too.
 * @throws RangeError when there is no field.
 * @throws TypeError when the fields are not of one family: one operation, a ring, an order or a codec.
 */
export const record = <F extends Fields>(name: string, fields: F): RecordStructure<F> => {
  const carriers = Object.entries(fields).map(([key, { carrier }]) => [key, carrier] as const);
  return recordWith(name, fields, recordCarrier(name, carriers)) as RecordStructure<F>;
};

/** The type of a field: its domain, and its structures by the names that the caller gives, for example `add` and `json`. */
export interface FieldType<T, S extends Fields = Fields> {
  readonly domain: Carrier<T>;
  /** The structures. The domain is the carrier of each one. */
  readonly structures: S;
}

/** One type for each field of a record, by the name of the field. */
export type FieldTypes = Readonly<Record<string, FieldType<any>>>;

/** The type of a record whose fields have types. */
export type RecordValue<F extends FieldTypes> = { readonly [K in keyof F]: F[K] extends FieldType<infer T> ? T : never };

/** The structures of a record, by name: only the names that each field has. */
export type RecordStructures<F extends FieldTypes> = {
  readonly [Name in keyof F[keyof F]["structures"] & string]: RecordStructure<{ readonly [K in keyof F]: F[K]["structures"][Name] }>;
};

/** The type of a record. It is the type of a field too, so a record can be a field of a record. */
export interface RecordType<F extends FieldTypes> {
  readonly domain: Carrier<RecordValue<F>>;
  readonly structures: RecordStructures<F>;
  /** The read and the change of each field. */
  readonly lenses: { readonly [K in keyof F]: Lens<RecordValue<F>, RecordValue<F>[K]> };
}

const lensOf = (name: string, key: string, carrier: Carrier<any>, focus: Carrier<any>): Lens<any, any> => ({
  level: "lens",
  name: `${name}.${showKey(key)}`,
  carrier,
  focus,
  get: { name: `get ${showKey(key)}`, symbol: "get", arity: 1, apply: (whole) => whole[key] },
  // The computed key makes an own field, also for the name `__proto__`.
  set: { name: `set ${showKey(key)}`, symbol: "set", arity: 2, apply: (whole, part) => ({ ...whole, [key]: part }) },
  claims: { setClosed: true, getOfSet: true, setOfGet: true, setOfSet: true },
});

/**
 * This function gives the type of a record from the types of its fields. The record gets each structure that all its
 * fields have by the same name, and only these. It also gets a lens for each field.
 *
 * @param name - The name of the record.
 * @param fields - The type of each field.
 * @returns The domain, the structures and the lenses. All of them have the same carrier.
 * @throws RangeError when there is no field.
 * @throws TypeError when a structure has another carrier than the domain of its field, or when the structures of one name
 * are not of one family.
 */
export const recordType = <F extends FieldTypes>(name: string, fields: F): RecordType<F> => {
  const entries = Object.entries(fields);
  const domain = recordCarrier(name, entries.map(([key, type]) => [key, type.domain]));
  for (const [key, type] of entries) {
    const strange = Object.entries(type.structures).find(([, { carrier }]) => carrier !== type.domain);
    if (strange !== undefined) throw new TypeError(`the structure ${strange[0]} of the field ${showKey(key)} has another carrier than its domain`);
  }
  const [first] = Object.values(fields);
  const shared = Object.keys(first?.structures ?? {}).filter((role) => entries.every(([, { structures }]) => Object.hasOwn(structures, role)));
  const structureOf = (role: string): AnyStructure =>
    recordWith(`${name} (${role})`, Object.fromEntries(entries.map(([key, { structures }]) => [key, structures[role] as AnyStructure])), domain);
  return {
    domain,
    structures: Object.fromEntries(shared.map((role) => [role, structureOf(role)])),
    lenses: Object.fromEntries(entries.map(([key, type]) => [key, lensOf(name, key, domain, type.domain)])),
  } as unknown as RecordType<F>;
};

/** The structures of a number: an add, a lattice and a way to JSON. */
type NumberField<T> = FieldType<T, { readonly add: Commutative<Group<T>>; readonly lattice: Lattice<T>; readonly json: Codec<T> }>;

/** The fields of `READING`. The field `final` has no add. */
export type ReadingFields = {
  readonly value: NumberField<Rational>;
  readonly count: NumberField<bigint>;
  readonly final: FieldType<boolean, { readonly lattice: BoundedLattice<boolean>; readonly json: Codec<boolean> }>;
};

/**
 * The type of a reading, as an example: a value, a count and a mark of the end. Each field has a lattice and a way to
 * JSON, so the record has both. The booleans have no add here, so the record has none.
 */
export const READING: RecordType<ReadingFields> = recordType<ReadingFields>("reading", {
  value: { domain: RATIONALS, structures: { add: RATIONAL_ADD, lattice: RATIONAL_LATTICE, json: RATIONAL_TEXT } },
  count: { domain: INTEGERS, structures: { add: INTEGER_ADD, lattice: INTEGER_LATTICE, json: INTEGER_TEXT } },
  final: { domain: BOOLEANS, structures: { lattice: BOOLEAN_LATTICE, json: BOOLEAN_JSON } },
});
