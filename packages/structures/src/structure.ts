/**
 * The types of the structures. A structure is plain data: it names its carrier, its operations and the laws that it
 * claims. Each level adds to the level below, and the types state this: a `Group<T>` is assignable to a `Monoid<T>`.
 *
 * @packageDocumentation
 */
import type { Decoded } from "@mark1russell7/integer/structure";
import type { Random } from "@mark1russell7/rigor-generators";

// The result of a decoder has one declaration, in the lowest package with a codec. docs/TYPE-LIBRARIES.md gives the reason.
export type { Decoded };

/**
 * A set of values. The function `equals` is exact: it has no tolerance. The doubles use `Object.is` for this reason.
 * The field `exact` tells if the values are exact mathematical values. Doubles are rounded, so their field is `false`.
 */
export interface Carrier<T> {
  /** The short name, for example `"Q"`. */
  readonly name: string;
  /** One line that tells which values the set has. */
  readonly description: string;
  readonly exact: boolean;
  readonly equals: (a: T, b: T) => boolean;
  /** This function tells if a value of the host type is a member of the set. */
  readonly contains: (a: T) => boolean;
  /** This function draws a member from a seeded source. The draw includes the edge values of the set. */
  readonly sample: (random: Random) => T;
  /** This function gives the text of a member. */
  readonly show: (a: T) => string;
  /** The list of the members of a small finite set. The runner then examines each tuple, not a sample. */
  readonly elements?: readonly T[];
}

/** A constant: an operation with no arguments. */
export interface Constant<T> {
  readonly name: string;
  readonly symbol: string;
  readonly arity: 0;
  readonly value: T;
}

/** An operation with one argument. */
export interface Unary<T> {
  readonly name: string;
  readonly symbol: string;
  readonly arity: 1;
  readonly apply: (a: T) => T;
}

/** An operation with two arguments. */
export interface Binary<T> {
  readonly name: string;
  readonly symbol: string;
  readonly arity: 2;
  readonly apply: (a: T, b: T) => T;
}

/** A relation between two values. */
export interface Relation<T> {
  readonly name: string;
  readonly symbol: string;
  readonly arity: 2;
  readonly apply: (a: T, b: T) => boolean;
}

/** A test of one value. A normal subgroup and an ideal use it for their members. */
export interface Predicate<T> {
  readonly name: string;
  readonly symbol: string;
  readonly arity: 1;
  readonly apply: (a: T) => boolean;
}

/** The names of the laws of one operation. */
export type MagmaLaw =
  | "closed"
  | "associative"
  | "commutative"
  | "idempotent"
  | "leftIdentity"
  | "rightIdentity"
  | "inverseClosed"
  | "leftInverse"
  | "rightInverse";

/** The names of the laws of a ring and a field. */
export type RingLaw = "leftDistributive" | "rightDistributive" | "noZeroDivisors" | "nontrivial" | "unitsAreNonzero" | "unitsAgree";

/** The names of the laws of a normal subgroup and an ideal. They examine the whole carrier, not only the representatives. */
export type CongruenceLaw = "reduceSettles" | "memberAgrees" | "congruentLeft" | "congruentRight" | "absorbsLeft" | "absorbsRight";

/** The names of the laws of an order and a lattice. */
export type OrderLaw =
  | "reflexive"
  | "antisymmetric"
  | "transitive"
  | "total"
  | "meetAgrees"
  | "joinAgrees"
  | "meetAbsorbs"
  | "joinAbsorbs"
  | "distributive";

/** The names of the laws of a complement, for example the not of the booleans. */
export type ComplementLaw = "complementClosed" | "complementMeets" | "complementJoins";

/** The names of the laws of a finite list of values: the next value and the value before. */
export type ChoiceLaw = "nextCovers" | "previousCovers";

/** The names of the laws of a map between two structures. */
export type MapLaw = "mapClosed" | "keepsOperations" | "keepsIdentities" | "keepsInverses" | "keepsOrder" | "keepsOperationsWithin" | "injective";

/** The names of the laws of a codec. */
export type CodecLaw = "encodesToJson" | "decodesBack" | "refusesForeign";

/** The names of the laws of an action. */
export type ActionLaw = "actionClosed" | "actionIdentity" | "actionAssociative" | "actionDistributive";

/** The names of the laws of a sum with a tag. */
export type SumLaw = "injectClosed" | "tagReads" | "projectInjects" | "injectProjects";

/** The names of the laws of a lens: the read and the change of one part of a value. */
export type LensLaw = "setClosed" | "getOfSet" | "setOfGet" | "setOfSet";

/** The names of the laws of a functor and a monad. */
export type ContainerLaw = "mapIdentity" | "mapComposition" | "unitLeft" | "unitRight" | "flatMapAssociative" | "mapAgrees";

/** The name of a law. The catalog `LAWS` has one law for each name. */
export type LawName =
  | MagmaLaw
  | RingLaw
  | OrderLaw
  | ComplementLaw
  | ChoiceLaw
  | CongruenceLaw
  | MapLaw
  | CodecLaw
  | ActionLaw
  | SumLaw
  | LensLaw
  | ContainerLaw;

/** The laws that a structure claims. The names of `Required` are necessary, and the names of `Optional` are permitted. */
export type Claims<Required extends LawName, Optional extends LawName = never> = { readonly [K in Required]: true } & {
  readonly [K in Optional]?: true;
};

/**
 * A law that a structure does not claim, with the arguments of a counterexample. A test replays each refutation, so
 * the note is not only a promise.
 */
export interface Refutation<T> {
  readonly law: LawName;
  /** The values of the counterexample. Their count is the arity of the law. */
  readonly arguments: readonly T[];
  /** The counterexample as text. */
  readonly note: string;
}

/**
 * A source of values for a law: a seeded sample, a text for a failure, and a list of the members of a small set. A
 * carrier is a source.
 */
export type LawSource<T> = Pick<Carrier<T>, "sample" | "show" | "elements">;

/** The names of the levels. The table `LEVELS` tells what each level adds. */
export type Level =
  | "magma"
  | "semigroup"
  | "unital-magma"
  | "monoid"
  | "group"
  | "ring"
  | "field"
  | "order"
  | "lattice"
  | "bounded-lattice"
  | "boolean-algebra"
  | "choice"
  | "normal-subgroup"
  | "ideal"
  | "structure-map"
  | "homomorphism"
  | "codec"
  | "action"
  | "sum"
  | "lens"
  | "functor"
  | "monad";

/**
 * This record tells how a root extension knows if its polynomial is irreducible. The verdict `unknown` gives no claim
 * of a field. The law runner cannot find a reducible polynomial by samples over an infinite carrier, so this proof
 * carries the claim of a field.
 */
export interface Evidence {
  readonly verdict: "irreducible" | "reducible" | "unknown";
  /** The method of the verdict. The value `none` means that no method applied. */
  readonly method: "degree-one" | "trial-division" | "rational-root" | "eisenstein" | "none";
  /** The verdict as text. */
  readonly note: string;
}

/** This record tells how a structure came from other structures. The runner tests the inputs too. */
export interface Construction {
  readonly name: "quotient" | "polynomial-ring" | "root-extension" | "record";
  /** The input structures, by their role in the construction. */
  readonly inputs: Readonly<Record<string, AnyStructure>>;
  readonly evidence?: Evidence;
}

type OptionalMagmaLaw = "associative" | "commutative" | "idempotent";

/** A carrier with one binary operation. This level claims only closure. */
export interface Magma<T> {
  readonly level: "magma" | "semigroup" | "unital-magma" | "monoid" | "group";
  readonly name: string;
  readonly carrier: Carrier<T>;
  readonly op: Binary<T>;
  readonly claims: Claims<"closed", OptionalMagmaLaw>;
  readonly refuted?: readonly Refutation<T>[];
  readonly construction?: Construction;
}

/** A magma whose operation is associative. */
export interface Semigroup<T> extends Magma<T> {
  readonly level: "semigroup" | "monoid" | "group";
  readonly claims: Claims<"closed" | "associative", OptionalMagmaLaw>;
}

/** A magma with an identity. The doubles under add are at this level, because their add is not associative. */
export interface UnitalMagma<T> extends Magma<T> {
  readonly level: "unital-magma" | "monoid" | "group";
  readonly identity: Constant<T>;
  readonly claims: Claims<"closed" | "leftIdentity" | "rightIdentity", OptionalMagmaLaw>;
}

/** A semigroup with an identity. */
export interface Monoid<T> extends Semigroup<T>, UnitalMagma<T> {
  readonly level: "monoid" | "group";
  readonly claims: Claims<"closed" | "associative" | "leftIdentity" | "rightIdentity", OptionalMagmaLaw>;
}

/** A monoid with an inverse for each value. */
export interface Group<T> extends Monoid<T> {
  readonly level: "group";
  readonly inverse: Unary<T>;
  readonly claims: Claims<
    "closed" | "associative" | "leftIdentity" | "rightIdentity" | "inverseClosed" | "leftInverse" | "rightInverse",
    OptionalMagmaLaw
  >;
}

/** This type adds the claim of commutativity to a structure with one operation. */
export type Commutative<S> = S & { readonly claims: { readonly commutative: true } };

/** This type adds the claims of a semilattice to a structure with one operation: commutative and idempotent. */
export type Semilattice<S> = S & {
  readonly claims: { readonly commutative: true; readonly idempotent: true };
};

/** A carrier with an additive commutative group and a multiplicative monoid that distributes over the add. */
export interface Ring<T> {
  readonly level: "ring" | "field";
  readonly name: string;
  readonly carrier: Carrier<T>;
  readonly additive: Commutative<Group<T>>;
  readonly multiplicative: Monoid<T>;
  readonly claims: Claims<"leftDistributive" | "rightDistributive", "noZeroDivisors">;
  readonly refuted?: readonly Refutation<T>[];
  readonly construction?: Construction;
}

/** A ring with a commutative multiplication. */
export type CommutativeRing<T> = Ring<T> & { readonly multiplicative: Commutative<Monoid<T>> };

/** A ring with a commutative multiplication, and a commutative group of units: all the values that are not zero. */
export interface Field<T> extends Ring<T> {
  readonly level: "field";
  readonly multiplicative: Commutative<Monoid<T>>;
  readonly units: Commutative<Group<T>>;
  readonly claims: Claims<"leftDistributive" | "rightDistributive" | "nontrivial" | "unitsAreNonzero" | "unitsAgree", "noZeroDivisors">;
}

/** A carrier with a partial order. The claim `total` is optional, because a product of total orders is not total. */
export interface Order<T> {
  readonly level: "order" | "lattice" | BoundedLevel;
  readonly name: string;
  readonly carrier: Carrier<T>;
  readonly leq: Relation<T>;
  readonly claims: Claims<"reflexive" | "antisymmetric" | "transitive", "total">;
  readonly refuted?: readonly Refutation<T>[];
  readonly construction?: Construction;
}

type BoundedLevel = "bounded-lattice" | "boolean-algebra" | "choice";

type LatticeLaw = "reflexive" | "antisymmetric" | "transitive" | "meetAgrees" | "joinAgrees" | "meetAbsorbs" | "joinAbsorbs";

/** An order with a meet and a join. Each one is a commutative idempotent semigroup that agrees with the order. */
export interface Lattice<T> extends Order<T> {
  readonly level: "lattice" | BoundedLevel;
  readonly meet: Semilattice<Semigroup<T>>;
  readonly join: Semilattice<Semigroup<T>>;
  readonly claims: Claims<LatticeLaw, "total" | "distributive">;
}

/** A lattice with a top and a bottom: the meet and the join are monoids. The identity of the meet is the top. */
export interface BoundedLattice<T> extends Lattice<T> {
  readonly level: BoundedLevel;
  readonly meet: Semilattice<Monoid<T>>;
  readonly join: Semilattice<Monoid<T>>;
}

/** A distributive lattice with a top, a bottom and a complement for each value. The booleans with and, or and not are the first example. */
export interface BooleanAlgebra<T> extends BoundedLattice<T> {
  readonly level: "boolean-algebra";
  readonly complement: Unary<T>;
  readonly claims: Claims<LatticeLaw | "distributive" | ComplementLaw, "total">;
}

/**
 * A finite list of values with a name for each value, for example the options of a select field. The order is the order
 * of the list. The meet of two values is the first of the two in the list, and the join is the second.
 */
export interface Choice<T> extends BoundedLattice<T> {
  readonly level: "choice";
  readonly carrier: Carrier<T> & { readonly elements: readonly T[] };
  /** This function gives the value after a value. It gives `undefined` for the last value. */
  readonly next: Mapping<T, T | undefined>;
  /** This function gives the value before a value. It gives `undefined` for the first value. */
  readonly previous: Mapping<T, T | undefined>;
  /** The way to the name of a value and back. A wrong name gives an error with the list of the names. */
  readonly names: Codec<T>;
  readonly claims: Claims<LatticeLaw | "distributive" | "total" | ChoiceLaw>;
}

/**
 * A subset of a group, as a map to one representative of each coset. The carrier is the whole group, so the runner
 * examines the laws on each value and not only on the representatives. The laws state that `reduce` respects the
 * operation. Thus the kernel of `reduce` is a normal subgroup, and a quotient keeps each equation of the group.
 */
export interface NormalSubgroup<T> {
  readonly level: "normal-subgroup" | "ideal";
  readonly name: string;
  readonly carrier: Carrier<T>;
  readonly group: Group<T>;
  readonly member: Predicate<T>;
  /** This operation gives the canonical representative of the coset of a value. */
  readonly reduce: Unary<T>;
  /** The list of the representatives, when the quotient is small and finite. */
  readonly representatives?: readonly T[];
  readonly claims: Claims<"reduceSettles" | "memberAgrees" | "congruentLeft" | "congruentRight">;
  readonly refuted?: readonly Refutation<T>[];
  readonly construction?: Construction;
}

/** A normal subgroup of the additive group of a ring, and `reduce` respects the multiplication too. */
export interface Ideal<T> extends NormalSubgroup<T> {
  readonly level: "ideal";
  readonly group: Commutative<Group<T>>;
  readonly ring: Ring<T>;
  readonly claims: Claims<"reduceSettles" | "memberAgrees" | "congruentLeft" | "congruentRight" | "absorbsLeft" | "absorbsRight">;
}

/** An ideal of a ring with a commutative multiplication. */
export type CommutativeIdeal<T> = Ideal<T> & { readonly ring: CommutativeRing<T> };

/** A function from the values of one set to the values of another set. */
export interface Mapping<A, B> {
  readonly name: string;
  readonly symbol: string;
  readonly arity: 1;
  readonly apply: (a: A) => B;
}

/**
 * A map from the carrier of one structure to the carrier of another structure. The two structures share an operation
 * when both have it in the same field, for example `additive/op`. The function `conforms` wants a claim or a refutation
 * of each law of the shared operations. Thus a map with a loss states its loss.
 */
export interface StructureMap<A, B> {
  readonly level: "structure-map" | "homomorphism";
  readonly name: string;
  /** The carrier of the source. */
  readonly carrier: Carrier<A>;
  readonly source: Structure<A>;
  readonly target: Structure<B>;
  readonly map: Mapping<A, B>;
  /** The way back. It gives the value of an image, and `undefined` for a value that is not an image. */
  readonly back?: Mapping<B, A | undefined>;
  /** The order of the target for the law `keepsOperationsWithin`, for example the inclusion of intervals. */
  readonly within?: Relation<B>;
  readonly claims: Claims<"mapClosed", Exclude<MapLaw, "mapClosed">>;
  readonly refuted?: readonly Refutation<A>[];
  readonly construction?: Construction;
}

/** A map that keeps each operation, each identity, each inverse and each order that its two structures share. */
export interface Homomorphism<A, B> extends StructureMap<A, B> {
  readonly level: "homomorphism";
}

/** A value of JSON. */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };

/** A way to JSON and back, with no loss. A text is JSON too, so a pair of `parse` and `toString` is a codec. */
export interface Codec<T> {
  readonly level: "codec";
  readonly name: string;
  readonly carrier: Carrier<T>;
  readonly encode: Mapping<T, Json>;
  readonly decode: Mapping<unknown, Decoded<T>>;
  /** Values that the decoder must refuse. Include near misses, for example a fraction that is not in lowest terms. */
  readonly foreign: readonly unknown[];
  readonly claims: Claims<CodecLaw>;
  readonly refuted?: readonly Refutation<unknown>[];
  readonly construction?: Construction;
}

/** A monoid of actors that acts on a set of points, for example the scalars on the vectors. */
export interface Action<A, P> {
  readonly level: "action";
  readonly name: string;
  /** The carrier of the points. */
  readonly carrier: Carrier<P>;
  readonly actor: Monoid<A>;
  readonly act: { readonly name: string; readonly symbol: string; readonly arity: 2; readonly apply: (a: A, p: P) => P };
  /** The operation of the points that each actor keeps, for the law `actionDistributive`. */
  readonly over?: Magma<P>;
  readonly claims: Claims<"actionClosed" | "actionIdentity" | "actionAssociative", "actionDistributive">;
  readonly refuted?: readonly Refutation<unknown>[];
  readonly construction?: Construction;
}

/** One case of a sum: the values of the case, the way into the sum and the way out of it. */
export interface SumCase<T, P> {
  readonly carrier: Carrier<P>;
  readonly inject: (value: P) => T;
  /** This function gives the value of the case. The sum gives it only a member with the tag of the case. */
  readonly project: (member: T) => P;
}

/** A sum with a tag: each member has exactly one case, and its tag names the case. */
export interface TaggedSum<T> {
  readonly level: "sum";
  readonly name: string;
  readonly carrier: Carrier<T>;
  /** The cases, by their tags. */
  readonly cases: Readonly<Record<string, SumCase<T, any>>>;
  readonly tagOf: Mapping<T, string>;
  readonly claims: Claims<SumLaw>;
  readonly refuted?: readonly Refutation<unknown>[];
  readonly construction?: Construction;
}

/** The read and the change of one part of a value. The change gives a new value, and the old value stays. */
export interface Lens<S, A> {
  readonly level: "lens";
  readonly name: string;
  /** The carrier of the whole values. */
  readonly carrier: Carrier<S>;
  /** The carrier of the part. */
  readonly focus: Carrier<A>;
  readonly get: Mapping<S, A>;
  readonly set: { readonly name: string; readonly symbol: string; readonly arity: 2; readonly apply: (whole: S, part: A) => S };
  readonly claims: Claims<LensLaw>;
  readonly refuted?: readonly Refutation<unknown>[];
  readonly construction?: Construction;
}

/**
 * A container with a `map`, for one type of elements. TypeScript has no type parameter of a higher kind, so `C` is the
 * type of the containers of the elements `A`. The carrier has the containers.
 */
export interface Functor<C, A> {
  readonly level: "functor" | "monad";
  readonly name: string;
  readonly carrier: Carrier<C>;
  readonly map: { readonly name: string; readonly symbol: string; readonly arity: 2; readonly apply: (container: C, f: (a: A) => A) => C };
  /** The functions of the law tests. */
  readonly functions: readonly Mapping<A, A>[];
  readonly claims: Claims<"mapIdentity" | "mapComposition", "unitLeft" | "unitRight" | "flatMapAssociative" | "mapAgrees">;
  readonly refuted?: readonly Refutation<unknown>[];
  readonly construction?: Construction;
}

/** A functor with a container of one value, and a `flatMap`. */
export interface Monad<C, A> extends Functor<C, A> {
  readonly level: "monad";
  /** The carrier of the elements. */
  readonly element: Carrier<A>;
  readonly of: Mapping<A, C>;
  readonly flatMap: { readonly name: string; readonly symbol: string; readonly arity: 2; readonly apply: (container: C, f: (a: A) => C) => C };
  /** The functions to containers of the law tests. */
  readonly arrows: readonly Mapping<A, C>[];
  readonly claims: Claims<ContainerLaw>;
}

/** A structure of any level. */
export type Structure<T> =
  | Magma<T>
  | Ring<T>
  | Order<T>
  | NormalSubgroup<T>
  | StructureMap<T, any>
  | Codec<T>
  | Action<any, T>
  | TaggedSum<T>
  | Lens<T, any>
  | Functor<T, any>;

/** A structure of any carrier, for a list of mixed structures. The type of each structure ties its values together. */
export type AnyStructure = Structure<any>;

/**
 * This function gives the carrier of the values that are not `zero`. A field uses it for its group of units.
 *
 * @param name - The name of the new carrier.
 * @param carrier - The whole carrier.
 * @param zero - The value to remove.
 */
export const withoutZero = <T>(name: string, carrier: Carrier<T>, zero: T): Carrier<T> => {
  const nonzero = (a: T): boolean => !carrier.equals(a, zero);
  const sample = (random: Random): T => {
    for (;;) {
      const value = carrier.sample(random);
      if (nonzero(value)) return value;
    }
  };
  return {
    name,
    description: `the values of ${carrier.name} without ${carrier.show(zero)}`,
    exact: carrier.exact,
    equals: carrier.equals,
    contains: (a) => carrier.contains(a) && nonzero(a),
    sample,
    show: carrier.show,
    ...(carrier.elements === undefined ? {} : { elements: carrier.elements.filter(nonzero) }),
  };
};

/**
 * This function refuses an inexact carrier. A construction over rounded values has no exact equality of cosets or of
 * coefficients, so it claims nothing.
 *
 * @param carrier - The input carrier.
 * @param construction - The name of the construction, for the message.
 * @throws TypeError when the carrier is not exact.
 */
export const requireExact = <T>(carrier: Carrier<T>, construction: string): void => {
  if (!carrier.exact) throw new TypeError(`no ${construction} over the inexact carrier ${carrier.name}`);
};
