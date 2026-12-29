/**
 * The finite sets from a list of names, for example the options of a select field. The list gives the order, the next
 * value and the value before.
 *
 * @packageDocumentation
 */
import { showValue } from "./equality.ts";
import { CODEC_CLAIMS, decoded, refused } from "./json.ts";
import type { Binary, Carrier, Choice, Codec, Mapping, Monoid, Semilattice } from "./structure.ts";

/** A value of a finite set. Each one is equal only to itself under `===`, so numbers are not here: `NaN` is not equal to `NaN`. */
export type Named = string | boolean | bigint | null;

/** This function gives the first text that is in the list two times. */
const firstDouble = (texts: readonly unknown[]): unknown => texts.find((text, at) => texts.indexOf(text) !== at);

/** Values near the names that are not names: another case, a space, a name that each object inherits, and other types. */
const nearMisses = (names: readonly string[]): readonly unknown[] => {
  const known = new Set<unknown>(names);
  const near = names.flatMap((name) => [`${name} `, name.toUpperCase(), name.toLowerCase(), [name]]);
  return [...near, "", "__proto__", "constructor", 0, null, true].filter((value) => !known.has(value));
};

/**
 * This function makes a finite set from a list of names, each one with its value. The order is the order of the list. The
 * meet of two values is the first of the two, and the join is the second.
 *
 * @param name - The name of the set.
 * @param members - Each name with its value, in the order of the set.
 * @returns The set, as data. Its field `names` reads and writes the names.
 * @throws RangeError when the list is empty, or when a name or a value is in it two times. Its operations throw a
 * RangeError with the list of the names for a value that is not in the set.
 */
export const finiteSet = <T extends Named>(name: string, members: readonly (readonly [string, T])[]): Choice<T> => {
  const names = members.map(([text]) => text);
  const values = members.map(([, value]) => value);
  if (values.length === 0) throw new RangeError(`the finite set ${name} has no name`);
  if (new Set(names).size < names.length) throw new RangeError(`the finite set ${name} has the name ${JSON.stringify(firstDouble(names))} two times`);
  if (new Set(values).size < values.length) throw new RangeError(`the finite set ${name} has the value ${String(firstDouble(values))} two times`);

  const ranks = new Map<unknown, number>(values.map((value, at) => [value, at]));
  const byName = new Map<unknown, T>(members);
  const strange = (text: unknown): string => `${showValue(text)} is not a name of ${name}: ${names.join(", ")}`;
  const rank = (value: T): number => {
    const found = ranks.get(value);
    if (found === undefined) throw new RangeError(strange(value));
    return found;
  };

  const carrier: Carrier<T> & { readonly elements: readonly T[] } = {
    name,
    description: `the values ${names.join(", ")}`,
    exact: true,
    equals: (a, b) => a === b,
    contains: (a) => ranks.has(a),
    sample: (random) => random.pick(values),
    show: (a) => names[rank(a)] as string,
    elements: values,
  };
  const step = (label: string, by: number): Mapping<T, T | undefined> => ({ name: label, symbol: label, arity: 1, apply: (a) => values[rank(a) + by] });
  const side = (op: Omit<Binary<T>, "arity">, end: string, value: T): Semilattice<Monoid<T>> => ({
    level: "monoid",
    name: `${name} (${op.name})`,
    carrier,
    op: { ...op, arity: 2 },
    identity: { name: end, symbol: end === "top" ? "⊤" : "⊥", arity: 0, value },
    claims: { closed: true, associative: true, commutative: true, idempotent: true, leftIdentity: true, rightIdentity: true },
  });
  const codec: Codec<T> = {
    level: "codec",
    name: `${name} as a name`,
    carrier,
    encode: { name: "name", symbol: "name", arity: 1, apply: (a) => names[rank(a)] as string },
    decode: { name: "value of a name", symbol: "value", arity: 1, apply: (json) => (byName.has(json) ? decoded(byName.get(json) as T) : refused(strange(json))) },
    foreign: nearMisses(names),
    claims: CODEC_CLAIMS,
  };
  return {
    level: "choice",
    name,
    carrier,
    leq: { name: "not after", symbol: "≤", arity: 2, apply: (a, b) => rank(a) <= rank(b) },
    meet: side({ name: "first", symbol: "∧", apply: (a, b) => (rank(a) <= rank(b) ? a : b) }, "top", values.at(-1) as T),
    join: side({ name: "second", symbol: "∨", apply: (a, b) => (rank(a) <= rank(b) ? b : a) }, "bottom", values[0] as T),
    next: step("next", 1),
    previous: step("previous", -1),
    names: codec,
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
      nextCovers: true,
      previousCovers: true,
    },
  };
};

/**
 * This function makes a finite set whose values are its names. The type of a value is the union of the names, so the
 * compiler refuses a wrong name in the code.
 *
 * @param name - The name of the set.
 * @param names - The names, in the order of the set.
 * @returns The set, as data.
 * @throws RangeError when the list is empty, or when a name is in it two times.
 */
export const choice = <const N extends string>(name: string, names: readonly N[]): Choice<N> =>
  finiteSet(
    name,
    names.map((text) => [text, text] as const),
  );

/** The sizes small, medium and large, as an example of a finite set. */
export const SIZE: Choice<"small" | "medium" | "large"> = choice("size", ["small", "medium", "large"]);
