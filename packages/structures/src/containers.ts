/**
 * The containers: a sum with a tag and its way to JSON, and the monad of the lists.
 *
 * @packageDocumentation
 */
import type { Random } from "@mark1russell7/rigor-generators";
import { random } from "@mark1russell7/rigor-generators";
import { isPlain, showValue } from "./equality.ts";
import { INTEGER_TEXT, INTEGERS } from "./integers.ts";
import { CODEC_CLAIMS, decoded, plainCodec, refused } from "./json.ts";
import type { Carrier, Codec, Json, Mapping, Monad, TaggedSum } from "./structure.ts";

/** The carriers of the cases of a sum, by their tags. */
export type Cases = Readonly<Record<string, Carrier<any>>>;

/** A member of a sum: the tag of its case, and the value of the case. */
export type Tagged<C extends Cases> = {
  readonly [K in keyof C & string]: { readonly tag: K; readonly value: C[K] extends Carrier<infer T> ? T : never };
}[keyof C & string];

/**
 * This function makes the sum of some carriers. A member has the tag of one case and a value of that case. The product
 * holds a value of each factor, and the sum holds a value of one case.
 *
 * @param name - The name of the sum.
 * @param cases - The carrier of each case, by its tag.
 * @returns The sum, as data. A small finite sum lists its members.
 * @throws RangeError when there is no case.
 */
export const sum = <const C extends Cases>(name: string, cases: C): TaggedSum<Tagged<C>> => {
  type Member = Tagged<C>;
  const entries = Object.entries<Carrier<any>>(cases);
  if (entries.length === 0) throw new RangeError(`the sum ${name} has no case`);
  const member = (tag: string, value: unknown): Member => ({ tag, value }) as Member;
  const carrierOf = ({ tag }: Member): Carrier<any> | undefined => (Object.hasOwn(cases, tag) ? cases[tag] : undefined);
  const lists = entries.map(([tag, carrier]) => carrier.elements?.map((value: unknown) => member(tag, value)));
  const carrier: Carrier<Member> = {
    name,
    description: `one of the cases ${entries.map(([tag, entry]) => `${tag} (${entry.name})`).join(", ")}`,
    exact: entries.every(([, entry]) => entry.exact),
    equals: (a, b) => a.tag === b.tag && carrierOf(a)?.equals(a.value, b.value) === true,
    contains: (a) => carrierOf(a)?.contains(a.value) === true,
    sample: (random) => {
      const [tag, entry] = random.pick(entries);
      return member(tag, entry.sample(random));
    },
    show: (a) => `${a.tag}(${carrierOf(a)?.show(a.value) ?? "?"})`,
    ...(lists.every((list) => list !== undefined) ? { elements: lists.flat() } : {}),
  };
  return {
    level: "sum",
    name,
    carrier,
    cases: Object.fromEntries(
      entries.map(([tag, entry]) => [tag, { carrier: entry, inject: (value: unknown) => member(tag, value), project: (a: Member) => a.value }]),
    ),
    tagOf: { name: "tag", symbol: "tag", arity: 1, apply: (a) => a.tag },
    claims: { injectClosed: true, tagReads: true, projectInjects: true, injectProjects: true },
  };
};

/** This function reads the own entry of a tag. Each object inherits the name `constructor`, and that name is then no case. */
const entryOf = <T>(entries: Readonly<Record<string, T>>, tag: unknown): T | undefined =>
  typeof tag === "string" && Object.hasOwn(entries, tag) ? entries[tag] : undefined;

const casesText = (entries: object): string => `the cases are ${Object.keys(entries).join(", ")}`;

/**
 * This function applies the function of the case of a member. The type wants one function for each case, so the compiler
 * refuses a missing case.
 *
 * @param member - A member of a sum.
 * @param handlers - One function for each tag, as an own field of the object.
 * @returns The result of the function of the case.
 * @throws RangeError when no function has the tag. This occurs only for a value that did not go through the compiler.
 */
export const match = <M extends { readonly tag: string; readonly value: unknown }, R>(
  member: M,
  handlers: { readonly [K in M["tag"]]: (value: Extract<M, { readonly tag: K }>["value"]) => R },
): R => {
  const handler = entryOf(handlers as Readonly<Record<string, (value: unknown) => R>>, member.tag);
  if (handler === undefined) throw new RangeError(`there is no case ${showValue(member.tag)}: ${casesText(handlers)}`);
  return handler(member.value);
};

/** One codec for each case of a sum. The compiler refuses a missing case. */
export type CaseCodecs<M extends { readonly tag: string; readonly value: unknown }> = {
  readonly [K in M["tag"]]: Codec<Extract<M, { readonly tag: K }>["value"]>;
};

/**
 * This function gives the values that the codec of a sum refuses. They have a missing tag, a tag of no case, a field too
 * many, or a value that the codec of the case refuses.
 */
const foreignMembers = (codecs: readonly (readonly [string, Codec<any>])[]): readonly unknown[] => {
  const draw = random("the foreign members of a sum");
  const unused = `${codecs.map(([tag]) => tag).join("")}?`;
  return [
    null,
    [],
    "",
    {},
    { tag: unused, value: null },
    ...codecs.flatMap(([tag, codec]) => {
      const value = codec.encode.apply(codec.carrier.sample(draw));
      return [tag, { tag }, { value }, { tag: [tag], value }, { tag, value, more: null }, ...codec.foreign.map((foreign) => ({ tag, value: foreign }))];
    }),
  ];
};

/**
 * This function gives the codec of a sum from one codec for each case. The JSON of a member is an object with the two
 * fields `tag` and `value`.
 *
 * @param sum - The sum.
 * @param codecs - The codec of each case, by its tag.
 * @returns The codec, as data. Its carrier is the carrier of the sum.
 * @throws TypeError when a case has no codec, when a codec has no case, or when a codec has another carrier than its case.
 */
export const sumCodec = <M extends { readonly tag: string; readonly value: unknown }>(sum: TaggedSum<M>, codecs: CaseCodecs<M>): Codec<M> => {
  const entries = Object.entries<Codec<any>>(codecs);
  const byTag = codecs as Readonly<Record<string, Codec<any>>>;
  const wrong =
    Object.entries(sum.cases).find(([tag, { carrier }]) => entryOf(byTag, tag)?.carrier !== carrier)?.[0] ??
    entries.find(([tag]) => entryOf(sum.cases, tag) === undefined)?.[0];
  if (wrong !== undefined) throw new TypeError(`the codecs of ${sum.name} do not agree with the case ${wrong}`);
  const decode = (json: unknown): ReturnType<Codec<M>["decode"]["apply"]> => {
    if (!isPlain(json) || Object.keys(json).length !== 2 || !Object.hasOwn(json, "tag") || !Object.hasOwn(json, "value")) {
      return refused("not an object with the two fields tag and value");
    }
    const { tag, value } = json;
    const codec = entryOf(byTag, tag);
    if (codec === undefined) return refused(`there is no case ${showValue(tag)}: ${casesText(codecs)}`);
    const part = codec.decode.apply(value);
    return part.tag === "err" ? refused(`the case ${tag as string}: ${part.error}`) : decoded(sum.cases[tag as string]?.inject(part.value) as M);
  };
  const encode = (member: M): Json => {
    const tag = sum.tagOf.apply(member);
    const codec = entryOf(byTag, tag);
    if (codec === undefined) throw new RangeError(`there is no case ${showValue(tag)}: ${casesText(codecs)}`);
    return { tag, value: codec.encode.apply(sum.cases[tag]?.project(member)) };
  };
  return {
    level: "codec",
    name: `${sum.name} as JSON`,
    carrier: sum.carrier,
    encode: { name: "encode", symbol: "encode", arity: 1, apply: encode },
    decode: { name: "decode", symbol: "decode", arity: 1, apply: decode },
    foreign: foreignMembers(entries),
    claims: CODEC_CLAIMS,
  };
};

/** The longest list that a sample of `listsOf` has. */
const LIST_LENGTH = 4;

/**
 * This function gives the carrier of the lists of a carrier.
 *
 * @param element - The carrier of the elements.
 */
export const listsOf = <T>(element: Carrier<T>): Carrier<readonly T[]> => ({
  name: `lists of ${element.name}`,
  description: `the finite lists of the values of ${element.name}`,
  exact: element.exact,
  equals: (a, b) => a.length === b.length && a.every((value, i) => element.equals(value, b[i] as T)),
  contains: (a) => Array.isArray(a) && a.every((value) => element.contains(value)),
  sample: (random: Random) => Array.from({ length: random.int(0, LIST_LENGTH) }, () => element.sample(random)),
  show: (a) => `[${a.map((value) => element.show(value)).join(", ")}]`,
});

/**
 * This function gives the monad of the lists of a carrier.
 *
 * @param element - The carrier of the elements.
 * @param functions - The functions of the law tests.
 * @param arrows - The functions to lists of the law tests.
 */
export const listMonad = <T>(element: Carrier<T>, functions: readonly Mapping<T, T>[], arrows: readonly Mapping<T, readonly T[]>[]): Monad<readonly T[], T> => ({
  level: "monad",
  name: `lists of ${element.name}`,
  carrier: listsOf(element),
  element,
  map: { name: "map", symbol: "map", arity: 2, apply: (list, f) => list.map((value) => f(value)) },
  of: { name: "of", symbol: "[·]", arity: 1, apply: (value) => [value] },
  flatMap: { name: "flatMap", symbol: "≫=", arity: 2, apply: (list, f) => list.flatMap((value) => f(value)) },
  functions,
  arrows,
  claims: { mapIdentity: true, mapComposition: true, unitLeft: true, unitRight: true, flatMapAssociative: true, mapAgrees: true },
});

/** The monad of the lists of integers. */
export const INTEGER_LISTS: Monad<readonly bigint[], bigint> = listMonad(
  INTEGERS,
  [
    { name: "successor", symbol: "+1", arity: 1, apply: (a) => a + 1n },
    { name: "double", symbol: "×2", arity: 1, apply: (a) => a * 2n },
  ],
  [
    { name: "with the successor", symbol: "[a, a+1]", arity: 1, apply: (a) => [a, a + 1n] },
    { name: "positive only", symbol: "a > 0", arity: 1, apply: (a) => (a > 0n ? [a] : []) },
  ],
);

/** The carrier with one value, `null`. A case with no data has this carrier. */
export const UNIT: Carrier<null> = {
  name: "1",
  description: "the value null alone",
  exact: true,
  equals: (a, b) => a === b,
  contains: (a) => a === null,
  sample: () => null,
  show: () => "null",
  elements: [null],
};

/** The value `null` as JSON. */
export const UNIT_JSON: Codec<null> = plainCodec(UNIT, ["null", "", 0, false, {}, []]);

/** A member of the optional integers. */
export type OptionalInteger = Tagged<{ readonly none: Carrier<null>; readonly some: Carrier<bigint> }>;

/** The optional integers, as a sum with the cases `none` and `some`. */
export const OPTIONAL_INTEGER: TaggedSum<OptionalInteger> = sum("Z or none", {
  none: UNIT,
  some: INTEGERS,
});

/** The optional integers as JSON, for example `{ "tag": "some", "value": "7" }`. */
export const OPTIONAL_INTEGER_JSON: Codec<OptionalInteger> = sumCodec(OPTIONAL_INTEGER, { none: UNIT_JSON, some: INTEGER_TEXT });
