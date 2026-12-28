/**
 * The integers over `bigint`: a commutative ring with no zero divisors. The data is in the entry `/structure` of
 * `@mark1russell7/integer`, and this file gives it the types of the catalog. The quotients of this ring are the integers
 * modulo `n`.
 *
 * @packageDocumentation
 */
import * as integer from "@mark1russell7/integer/structure";
import type { Carrier, Codec, Commutative, CommutativeRing, Group, Lattice, Monoid } from "./structure.ts";

/** The carrier of the integers. */
export const INTEGERS: Carrier<bigint> = integer.INTEGERS;

/** The integers as decimal texts. Each integer has one text. */
export const INTEGER_TEXT: Codec<bigint> = integer.INTEGER_TEXT;

/** The commutative group of the integers under add. */
export const INTEGER_ADD: Commutative<Group<bigint>> = integer.INTEGER_ADD;

/** The commutative monoid of the integers under multiplication. */
export const INTEGER_MUL: Commutative<Monoid<bigint>> = integer.INTEGER_MUL;

/** The ring of the integers. */
export const INTEGER_RING: CommutativeRing<bigint> = integer.INTEGER_RING;

/** The lattice of the integers under min and max. It has no top and no bottom. */
export const INTEGER_LATTICE: Lattice<bigint> = integer.INTEGER_LATTICE;
