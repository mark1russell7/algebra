/**
 * The rationals: a field and a lattice. The data is in the entry `/structure` of `@mark1russell7/rational`, and this file
 * gives it the types of the catalog.
 *
 * @packageDocumentation
 */
import type { Rational } from "@mark1russell7/rational";
import * as rational from "@mark1russell7/rational/structure";
import type { Carrier, Codec, Commutative, Field, Group, Lattice, Monoid, Order, Semigroup, Semilattice } from "./structure.ts";

/** The carrier of the rationals. */
export const RATIONALS: Carrier<Rational> = rational.RATIONALS;

/** The rationals as texts, `"n/d"` or `"n"`. Each rational has one text. */
export const RATIONAL_TEXT: Codec<Rational> = rational.RATIONAL_TEXT;

/** The commutative group of the rationals under add. */
export const RATIONAL_ADD: Commutative<Group<Rational>> = rational.RATIONAL_ADD;

/** The commutative monoid of the rationals under multiplication. */
export const RATIONAL_MUL: Commutative<Monoid<Rational>> = rational.RATIONAL_MUL;

/** The commutative group of the rationals that are not zero, under multiplication. */
export const RATIONAL_UNITS: Commutative<Group<Rational>> = rational.RATIONAL_UNITS;

/** The field of the rationals. */
export const RATIONAL_FIELD: Field<Rational> = rational.RATIONAL_FIELD;

/** The rationals under the least of two values. It has no identity, because the rationals have no top. */
export const RATIONAL_MIN: Semilattice<Semigroup<Rational>> = rational.RATIONAL_MIN;

/** The rationals under the greatest of two values. It has no identity, because the rationals have no bottom. */
export const RATIONAL_MAX: Semilattice<Semigroup<Rational>> = rational.RATIONAL_MAX;

/** The total order of the rationals. */
export const RATIONAL_ORDER: Order<Rational> = rational.RATIONAL_ORDER;

/** The lattice of the rationals under min and max. It has no top and no bottom. */
export const RATIONAL_LATTICE: Lattice<Rational> = rational.RATIONAL_LATTICE;
