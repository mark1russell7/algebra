/**
 * The product of two structures: the first construction. It acts on each side of a pair. It claims exactly the laws
 * that both factors claim and that a product preserves. Thus the product of two fields is a ring, not a field.
 *
 * @packageDocumentation
 */
import { actOnParts, carrierOfParts } from "./factors.ts";
import type { Shape } from "./factors.ts";
import type { AnyStructure, BooleanAlgebra, BoundedLattice, Group, Lattice, Magma, Monoid, Order, Ring, Semigroup, UnitalMagma } from "./structure.ts";

/** A value of a product. */
export type Pair<A, B> = readonly [A, B];

const PAIR: Shape = {
  named: (texts) => texts.join(" × "),
  shown: (texts) => `(${texts.join(", ")})`,
  read: (value, at) => value[at],
  build: (parts) => parts,
  fits: (value) => Array.isArray(value) && value.length === 2,
};

/**
 * This function gives the product of two structures. The operations act on each side of a pair. The result has the
 * highest level that both factors reach, without `field` and `choice`. A pair with a zero side has no inverse, and two lists have no one next value.
 *
 * @param a - The first factor.
 * @param b - The second factor.
 * @returns A new structure. Its claims are the laws that both factors claim and that a product preserves. Its
 * refutations are empty: a refuted law of a factor is only not claimed.
 * @throws TypeError when the factors are not of one family: one operation, a ring, or an order.
 */
export function product<A, B>(a: BooleanAlgebra<A>, b: BooleanAlgebra<B>): BooleanAlgebra<Pair<A, B>>;
export function product<A, B>(a: BoundedLattice<A>, b: BoundedLattice<B>): BoundedLattice<Pair<A, B>>;
export function product<A, B>(a: Lattice<A>, b: Lattice<B>): Lattice<Pair<A, B>>;
export function product<A, B>(a: Order<A>, b: Order<B>): Order<Pair<A, B>>;
export function product<A, B>(a: Ring<A>, b: Ring<B>): Ring<Pair<A, B>>;
export function product<A, B>(a: Group<A>, b: Group<B>): Group<Pair<A, B>>;
export function product<A, B>(a: Monoid<A>, b: Monoid<B>): Monoid<Pair<A, B>>;
export function product<A, B>(a: Semigroup<A>, b: Semigroup<B>): Semigroup<Pair<A, B>>;
export function product<A, B>(a: UnitalMagma<A>, b: UnitalMagma<B>): UnitalMagma<Pair<A, B>>;
export function product<A, B>(a: Magma<A>, b: Magma<B>): Magma<Pair<A, B>>;
export function product(a: AnyStructure, b: AnyStructure): AnyStructure {
  const [left, right] = [a.carrier, b.carrier];
  const carrier = carrierOfParts(PAIR, [left, right], `${left.name} × ${right.name}`, `the pairs of ${left.name} and ${right.name}`);
  const result = actOnParts(PAIR, [a, b], carrier);
  if (result === undefined) throw new TypeError(`no product of ${a.level} and ${b.level}`);
  return result;
}
