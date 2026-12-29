/**
 * The structures that act on each part of a value. A pair has two parts, and a record has one part for each field. The
 * result claims exactly the laws that all factors claim and that a product preserves.
 *
 * @packageDocumentation
 */
import { LAWS } from "./laws.ts";
import { allTuples } from "./runner.ts";
import type { Binary, Carrier, Constant, LawName, Relation, Unary } from "./structure.ts";

// The functions of this file read fields by presence. The types of `product` and `record` state the results, and `conforms` tests them.
type Wide = any;

/** How a value holds one part for each factor. */
export interface Shape {
  /** The name of a structure or of an operation, from the names of the factors. */
  readonly named: (texts: readonly string[]) => string;
  /** The text of a value, from the texts of its parts. */
  readonly shown: (texts: readonly string[]) => string;
  readonly read: (value: Wide, at: number) => unknown;
  readonly build: (parts: readonly unknown[]) => Wide;
  /** This function tells if a value of the host type has one part for each factor, and no other part. */
  readonly fits: (value: unknown) => boolean;
}

/** The largest count of elements that a carrier lists. The runner examines each tuple of a small carrier. */
const LISTED_LIMIT = 4096;

/**
 * This function gives the carrier of the values with one part from each carrier.
 *
 * @param shape - How a value holds its parts.
 * @param carriers - The carriers of the parts.
 * @param name - The name of the new carrier.
 * @param description - The description of the new carrier.
 */
export const carrierOfParts = (shape: Shape, carriers: readonly Carrier<Wide>[], name: string, description: string): Carrier<Wide> => {
  const lists = carriers.flatMap(({ elements }) => (elements === undefined ? [] : [elements]));
  const listed = lists.length === carriers.length && lists.reduce((count, list) => count * list.length, 1) <= LISTED_LIMIT;
  return {
    name,
    description,
    exact: carriers.every((carrier) => carrier.exact),
    equals: (x, y) => carriers.every((carrier, at) => carrier.equals(shape.read(x, at), shape.read(y, at))),
    contains: (x) => shape.fits(x) && carriers.every((carrier, at) => carrier.contains(shape.read(x, at))),
    sample: (random) => shape.build(carriers.map((carrier) => carrier.sample(random))),
    show: (x) => shape.shown(carriers.map((carrier, at) => carrier.show(shape.read(x, at)))),
    ...(listed ? { elements: [...allTuples(lists)].map(shape.build) } : {}),
  };
};

const sharedClaims = (factors: readonly Wide[]): Readonly<Partial<Record<LawName, true>>> =>
  Object.fromEntries(
    (Object.keys(factors[0].claims) as LawName[])
      .filter((name) => LAWS[name].preservedByProduct && factors.every((factor) => name in factor.claims))
      .map((name) => [name, true]),
  );

const namesOf = (shape: Shape, parts: readonly { readonly name: string; readonly symbol: string }[]): { readonly name: string; readonly symbol: string } => ({
  name: shape.named(parts.map((part) => part.name)),
  symbol: shape.named(parts.map((part) => part.symbol)),
});

const binary = (shape: Shape, parts: readonly Binary<Wide>[]): Binary<Wide> => ({
  ...namesOf(shape, parts),
  arity: 2,
  apply: (x, y) => shape.build(parts.map((part, at) => part.apply(shape.read(x, at), shape.read(y, at)))),
});

const unary = (shape: Shape, parts: readonly Unary<Wide>[]): Unary<Wide> => ({
  ...namesOf(shape, parts),
  arity: 1,
  apply: (x) => shape.build(parts.map((part, at) => part.apply(shape.read(x, at)))),
});

const constant = (shape: Shape, parts: readonly Constant<Wide>[]): Constant<Wide> => ({
  name: shape.named(parts.map((part) => part.name)),
  symbol: shape.shown(parts.map((part) => part.symbol)),
  arity: 0,
  value: shape.build(parts.map((part) => part.value)),
});

const relation = (shape: Shape, parts: readonly Relation<Wide>[]): Relation<Wide> => ({
  ...namesOf(shape, parts),
  arity: 2,
  apply: (x, y) => parts.every((part, at) => part.apply(shape.read(x, at), shape.read(y, at))),
});

const all = (factors: readonly Wide[], field: string): boolean => factors.every((factor) => field in factor);

const each = (factors: readonly Wide[], field: string): readonly Wide[] => factors.map((factor) => factor[field]);

const oneOperation = (shape: Shape, factors: readonly Wide[], carrier: Carrier<Wide>): Wide => {
  const claims = sharedClaims(factors);
  const unital = all(factors, "identity");
  const invertible = all(factors, "inverse");
  const associative = claims.associative === true;
  const level = invertible ? "group" : unital ? (associative ? "monoid" : "unital-magma") : associative ? "semigroup" : "magma";
  return {
    level,
    name: shape.named(each(factors, "name")),
    carrier,
    op: binary(shape, each(factors, "op")),
    ...(unital ? { identity: constant(shape, each(factors, "identity")) } : {}),
    ...(invertible ? { inverse: unary(shape, each(factors, "inverse")) } : {}),
    claims,
  };
};

const ordered = (shape: Shape, factors: readonly Wide[], carrier: Carrier<Wide>): Wide => {
  const order = {
    level: "order",
    name: shape.named(each(factors, "name")),
    carrier,
    leq: relation(shape, each(factors, "leq")),
    claims: sharedClaims(factors),
  };
  if (!all(factors, "meet")) return order;
  const meet = oneOperation(shape, each(factors, "meet"), carrier);
  const join = oneOperation(shape, each(factors, "join"), carrier);
  const complemented = all(factors, "complement");
  return {
    ...order,
    level: complemented ? "boolean-algebra" : "identity" in meet && "identity" in join ? "bounded-lattice" : "lattice",
    meet,
    join,
    ...(complemented ? { complement: unary(shape, each(factors, "complement")) } : {}),
  };
};

/**
 * This function gives the structure that acts on each part of a value. It has the highest level that all factors
 * reach, without `field` and `choice`. A pair with a zero side has no inverse, and two lists have no one next value.
 *
 * @param shape - How a value holds its parts.
 * @param factors - The structures of the parts. There is at least one.
 * @param carrier - The carrier of the values.
 * @returns The structure, or `undefined` when the factors are not of one family: one operation, a ring or an order.
 */
export const actOnParts = (shape: Shape, factors: readonly Wide[], carrier: Carrier<Wide>): Wide => {
  if (all(factors, "additive")) {
    return {
      level: "ring",
      name: shape.named(each(factors, "name")),
      carrier,
      additive: oneOperation(shape, each(factors, "additive"), carrier),
      multiplicative: oneOperation(shape, each(factors, "multiplicative"), carrier),
      claims: sharedClaims(factors),
    };
  }
  if (all(factors, "leq")) return ordered(shape, factors, carrier);
  if (all(factors, "op")) return oneOperation(shape, factors, carrier);
  return undefined;
};
