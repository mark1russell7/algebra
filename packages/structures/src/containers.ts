/**
 * The containers: a sum with a tag, and the monad of the lists.
 *
 * @packageDocumentation
 */
import type { Random } from "@mark1russell7/rigor-generators";
import { INTEGERS } from "./integers.ts";
import type { Carrier, Mapping, Monad, TaggedSum } from "./structure.ts";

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

/**
 * This function applies the function of the case of a member. The type wants one function for each case.
 *
 * @param member - A member of a sum.
 * @param handlers - One function for each tag.
 * @returns The result of the function of the case.
 */
export const match = <M extends { readonly tag: string; readonly value: unknown }, R>(
  member: M,
  handlers: { readonly [K in M["tag"]]: (value: Extract<M, { readonly tag: K }>["value"]) => R },
): R => (handlers[member.tag as M["tag"]] as (value: unknown) => R)(member.value);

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

/** The optional integers, as a sum with the cases `none` and `some`. */
export const OPTIONAL_INTEGER: TaggedSum<Tagged<{ readonly none: Carrier<null>; readonly some: Carrier<bigint> }>> = sum("Z or none", {
  none: UNIT,
  some: INTEGERS,
});
