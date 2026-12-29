/**
 * The laws, as data. A law names its arity, its statement and its check. One generic runner reads this catalog, so a
 * new law needs no new test code.
 *
 * @packageDocumentation
 */
import { structuralEquals, showValue, throughJson } from "./equality.ts";
import { sharedOperations } from "./shared.ts";
import type {
  Action,
  BooleanAlgebra,
  BoundedLattice,
  Choice,
  Codec,
  Field,
  Functor,
  Group,
  Homomorphism,
  Ideal,
  Lattice,
  LawName,
  LawSource,
  Lens,
  Level,
  Magma,
  Mapping,
  Monad,
  Monoid,
  NormalSubgroup,
  Order,
  Ring,
  Semigroup,
  StructureMap,
  TaggedSum,
  UnitalMagma,
} from "./structure.ts";

/** The count of the values of a law. */
export type Arity = 0 | 1 | 2 | 3;

/** The arguments of a law of arity `N`. */
export type LawArguments<T, N extends Arity> = N extends 0
  ? readonly []
  : N extends 1
    ? readonly [T]
    : N extends 2
      ? readonly [T, T]
      : readonly [T, T, T];

/** The type of the structure of each level. */
export interface LevelShapes<T> {
  readonly magma: Magma<T>;
  readonly semigroup: Semigroup<T>;
  readonly "unital-magma": UnitalMagma<T>;
  readonly monoid: Monoid<T>;
  readonly group: Group<T>;
  readonly ring: Ring<T>;
  readonly field: Field<T>;
  readonly order: Order<T>;
  readonly lattice: Lattice<T>;
  readonly "bounded-lattice": BoundedLattice<T>;
  readonly "boolean-algebra": BooleanAlgebra<T>;
  readonly choice: Choice<T>;
  readonly "normal-subgroup": NormalSubgroup<T>;
  readonly ideal: Ideal<T>;
  readonly "structure-map": StructureMap<T, any>;
  readonly homomorphism: Homomorphism<T, any>;
  readonly codec: Codec<T>;
  readonly action: Action<any, T>;
  readonly sum: TaggedSum<T>;
  readonly lens: Lens<T, any>;
  readonly functor: Functor<T, any>;
  readonly monad: Monad<T, any>;
}

/** A law of the structures of level `L` and above, over `N` values of the carrier. */
export interface Law<L extends Level, N extends Arity> {
  readonly name: LawName;
  /** The lowest level that has the operations of the law. */
  readonly level: L;
  readonly arity: N;
  /** The law as text. */
  readonly statement: string;
  /**
   * This field tells if a product keeps the law. A law that holds at each pair of a product keeps it, when it holds in
   * each factor. A law with a choice in it (`total`) or a claim of two different values (`nontrivial`) does not.
   */
  readonly preservedByProduct: boolean;
  /**
   * This field tells if a quotient keeps the law. An equation over the operations stays true on the cosets. A law with
   * a claim of two different values does not stay true: the integers have no zero divisors, and the integers modulo 6 do.
   */
  readonly preservedByQuotient: boolean;
  readonly check: <T>(structure: LevelShapes<T>[L], values: LawArguments<T, N>) => boolean;
}

/** A law of any level and arity. The runner gives it the structure and the values that the catalog tells. */
export interface AnyLaw {
  readonly name: LawName;
  readonly level: Level;
  readonly arity: Arity;
  readonly statement: string;
  readonly preservedByProduct: boolean;
  readonly preservedByQuotient: boolean;
  /** The optional fields of the level that a claim of this law needs. */
  readonly needs?: readonly string[];
  /** The source of each argument, in order. A law with no such field draws each argument from the carrier. */
  readonly sources?: (structure: never) => readonly LawSource<any>[];
  readonly check: (structure: never, values: never) => boolean;
}

/** A law whose arguments come from their own sources, for example an actor and a point. */
interface LawOver<S, A extends readonly unknown[]> {
  readonly name: LawName;
  readonly level: Level;
  readonly arity: A["length"] & Arity;
  readonly statement: string;
  readonly needs?: readonly string[];
  readonly sources: (structure: S) => readonly LawSource<any>[];
  readonly check: (structure: S, values: A) => boolean;
}

const law = <L extends Level, N extends Arity>(definition: Law<L, N>): AnyLaw => definition;

/** A product or a quotient does not keep these laws, because the two constructions have no map and no container. */
const lawOver = <S, A extends readonly unknown[]>(definition: LawOver<S, A>): AnyLaw => ({
  ...definition,
  preservedByProduct: false,
  preservedByQuotient: false,
});

type AnyMap = StructureMap<any, any>;
type AnyAction = Action<any, any>;
type AnyLens = Lens<any, any>;
type AnyFunctor = Functor<any, any>;
type AnyMonad = Monad<any, any>;

/** This function gives the source of a list of named functions. A test of a small carrier gets each of them. */
const listed = <F extends { readonly name: string }>(functions: readonly F[]): LawSource<F> => ({
  elements: functions,
  sample: (random) => random.pick(functions),
  show: (f) => f.name,
});

const foreignValues = (codec: Codec<any>): LawSource<unknown> => ({
  elements: codec.foreign,
  sample: (random) => random.pick(codec.foreign),
  show: showValue,
});

/** The value of one case of a sum, with its tag. */
interface CaseValue {
  readonly tag: string;
  readonly value: unknown;
}

const caseValues = (sum: TaggedSum<any>): LawSource<CaseValue> => {
  const cases = Object.entries(sum.cases);
  const lists = cases.map(([tag, { carrier }]) => carrier.elements?.map((value): CaseValue => ({ tag, value })));
  return {
    sample: (random) => {
      const [tag, { carrier }] = random.pick(cases);
      return { tag, value: carrier.sample(random) };
    },
    show: ({ tag, value }) => `${tag}: ${sum.cases[tag]?.carrier.show(value)}`,
    ...(lists.every((list) => list !== undefined) ? { elements: lists.flat() } : {}),
  };
};

const caseOf = (sum: TaggedSum<any>, tag: string): TaggedSum<any>["cases"][string] => {
  const found = Object.hasOwn(sum.cases, tag) ? sum.cases[tag] : undefined;
  if (found === undefined) throw new RangeError(`${sum.name} has no case ${tag}`);
  return found;
};

const same = <T>(structure: { readonly carrier: { readonly equals: (a: T, b: T) => boolean } }, a: T, b: T): boolean =>
  structure.carrier.equals(a, b);

/**
 * This function tells if `found` is the nearest value to `a` on one side. It tests one other value `b` at a time. With
 * no nearest value, no `b` is on that side.
 */
const isNearest = <T>(s: Choice<T>, a: T, found: T | undefined, b: T, before: (x: T, y: T) => boolean): boolean => {
  const beyond = before(a, b) && !same(s, a, b);
  if (found === undefined) return !beyond;
  return s.carrier.contains(found) && before(a, found) && !same(s, a, found) && (!beyond || before(found, b));
};

/** The laws, by name. */
export const LAWS: Readonly<Record<LawName, AnyLaw>> = {
  closed: law<"magma", 2>({
    name: "closed",
    level: "magma",
    arity: 2,
    statement: "a · b is in the carrier",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a, b]) => s.carrier.contains(s.op.apply(a, b)),
  }),
  associative: law<"magma", 3>({
    name: "associative",
    level: "magma",
    arity: 3,
    statement: "(a · b) · c = a · (b · c)",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a, b, c]) => same(s, s.op.apply(s.op.apply(a, b), c), s.op.apply(a, s.op.apply(b, c))),
  }),
  commutative: law<"magma", 2>({
    name: "commutative",
    level: "magma",
    arity: 2,
    statement: "a · b = b · a",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a, b]) => same(s, s.op.apply(a, b), s.op.apply(b, a)),
  }),
  idempotent: law<"magma", 1>({
    name: "idempotent",
    level: "magma",
    arity: 1,
    statement: "a · a = a",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a]) => same(s, s.op.apply(a, a), a),
  }),
  leftIdentity: law<"unital-magma", 1>({
    name: "leftIdentity",
    level: "unital-magma",
    arity: 1,
    statement: "e · a = a",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a]) => same(s, s.op.apply(s.identity.value, a), a),
  }),
  rightIdentity: law<"unital-magma", 1>({
    name: "rightIdentity",
    level: "unital-magma",
    arity: 1,
    statement: "a · e = a",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a]) => same(s, s.op.apply(a, s.identity.value), a),
  }),
  inverseClosed: law<"group", 1>({
    name: "inverseClosed",
    level: "group",
    arity: 1,
    statement: "the inverse of a is in the carrier",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a]) => s.carrier.contains(s.inverse.apply(a)),
  }),
  leftInverse: law<"group", 1>({
    name: "leftInverse",
    level: "group",
    arity: 1,
    statement: "a⁻¹ · a = e",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a]) => same(s, s.op.apply(s.inverse.apply(a), a), s.identity.value),
  }),
  rightInverse: law<"group", 1>({
    name: "rightInverse",
    level: "group",
    arity: 1,
    statement: "a · a⁻¹ = e",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a]) => same(s, s.op.apply(a, s.inverse.apply(a)), s.identity.value),
  }),
  leftDistributive: law<"ring", 3>({
    name: "leftDistributive",
    level: "ring",
    arity: 3,
    statement: "a × (b + c) = (a × b) + (a × c)",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a, b, c]) => {
      const add = s.additive.op.apply;
      const mul = s.multiplicative.op.apply;
      return same(s, mul(a, add(b, c)), add(mul(a, b), mul(a, c)));
    },
  }),
  rightDistributive: law<"ring", 3>({
    name: "rightDistributive",
    level: "ring",
    arity: 3,
    statement: "(a + b) × c = (a × c) + (b × c)",
    preservedByProduct: true,
    preservedByQuotient: true,
    check: (s, [a, b, c]) => {
      const add = s.additive.op.apply;
      const mul = s.multiplicative.op.apply;
      return same(s, mul(add(a, b), c), add(mul(a, c), mul(b, c)));
    },
  }),
  noZeroDivisors: law<"ring", 2>({
    name: "noZeroDivisors",
    level: "ring",
    arity: 2,
    statement: "a × b = 0 gives a = 0 or b = 0",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => {
      const zero = s.additive.identity.value;
      return !same(s, s.multiplicative.op.apply(a, b), zero) || same(s, a, zero) || same(s, b, zero);
    },
  }),
  nontrivial: law<"field", 0>({
    name: "nontrivial",
    level: "field",
    arity: 0,
    statement: "0 ≠ 1",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s) => !same(s, s.additive.identity.value, s.multiplicative.identity.value),
  }),
  unitsAreNonzero: law<"field", 1>({
    name: "unitsAreNonzero",
    level: "field",
    arity: 1,
    statement: "a is a unit when a ≠ 0",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a]) => s.units.carrier.contains(a) === !same(s, a, s.additive.identity.value),
  }),
  unitsAgree: law<"field", 2>({
    name: "unitsAgree",
    level: "field",
    arity: 2,
    statement: "the operation of the units is the multiplication",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => {
      const zero = s.additive.identity.value;
      return same(s, a, zero) || same(s, b, zero) || same(s, s.units.op.apply(a, b), s.multiplicative.op.apply(a, b));
    },
  }),
  reflexive: law<"order", 1>({
    name: "reflexive",
    level: "order",
    arity: 1,
    statement: "a ≤ a",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a]) => s.leq.apply(a, a),
  }),
  antisymmetric: law<"order", 2>({
    name: "antisymmetric",
    level: "order",
    arity: 2,
    statement: "a ≤ b and b ≤ a give a = b",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b]) => !s.leq.apply(a, b) || !s.leq.apply(b, a) || same(s, a, b),
  }),
  transitive: law<"order", 3>({
    name: "transitive",
    level: "order",
    arity: 3,
    statement: "a ≤ b and b ≤ c give a ≤ c",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b, c]) => !s.leq.apply(a, b) || !s.leq.apply(b, c) || s.leq.apply(a, c),
  }),
  total: law<"order", 2>({
    name: "total",
    level: "order",
    arity: 2,
    statement: "a ≤ b or b ≤ a",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => s.leq.apply(a, b) || s.leq.apply(b, a),
  }),
  meetAgrees: law<"lattice", 2>({
    name: "meetAgrees",
    level: "lattice",
    arity: 2,
    statement: "a ≤ b exactly when a ∧ b = a",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b]) => s.leq.apply(a, b) === same(s, s.meet.op.apply(a, b), a),
  }),
  joinAgrees: law<"lattice", 2>({
    name: "joinAgrees",
    level: "lattice",
    arity: 2,
    statement: "a ≤ b exactly when a ∨ b = b",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b]) => s.leq.apply(a, b) === same(s, s.join.op.apply(a, b), b),
  }),
  meetAbsorbs: law<"lattice", 2>({
    name: "meetAbsorbs",
    level: "lattice",
    arity: 2,
    statement: "a ∧ (a ∨ b) = a",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b]) => same(s, s.meet.op.apply(a, s.join.op.apply(a, b)), a),
  }),
  joinAbsorbs: law<"lattice", 2>({
    name: "joinAbsorbs",
    level: "lattice",
    arity: 2,
    statement: "a ∨ (a ∧ b) = a",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b]) => same(s, s.join.op.apply(a, s.meet.op.apply(a, b)), a),
  }),
  distributive: law<"lattice", 3>({
    name: "distributive",
    level: "lattice",
    arity: 3,
    statement: "a ∧ (b ∨ c) = (a ∧ b) ∨ (a ∧ c)",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a, b, c]) => {
      const meet = s.meet.op.apply;
      const join = s.join.op.apply;
      return same(s, meet(a, join(b, c)), join(meet(a, b), meet(a, c)));
    },
  }),
  complementClosed: law<"boolean-algebra", 1>({
    name: "complementClosed",
    level: "boolean-algebra",
    arity: 1,
    statement: "¬a is in the carrier",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a]) => s.carrier.contains(s.complement.apply(a)),
  }),
  complementMeets: law<"boolean-algebra", 1>({
    name: "complementMeets",
    level: "boolean-algebra",
    arity: 1,
    statement: "a ∧ ¬a = ⊥",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a]) => same(s, s.meet.op.apply(a, s.complement.apply(a)), s.join.identity.value),
  }),
  complementJoins: law<"boolean-algebra", 1>({
    name: "complementJoins",
    level: "boolean-algebra",
    arity: 1,
    statement: "a ∨ ¬a = ⊤",
    preservedByProduct: true,
    preservedByQuotient: false,
    check: (s, [a]) => same(s, s.join.op.apply(a, s.complement.apply(a)), s.meet.identity.value),
  }),
  nextCovers: law<"choice", 2>({
    name: "nextCovers",
    level: "choice",
    arity: 2,
    statement: "next(a) is the least value above a, and only the last value has none",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => isNearest(s, a, s.next.apply(a), b, s.leq.apply),
  }),
  previousCovers: law<"choice", 2>({
    name: "previousCovers",
    level: "choice",
    arity: 2,
    statement: "previous(a) is the greatest value below a, and only the first value has none",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => isNearest(s, a, s.previous.apply(a), b, (x, y) => s.leq.apply(y, x)),
  }),
  reduceSettles: law<"normal-subgroup", 1>({
    name: "reduceSettles",
    level: "normal-subgroup",
    arity: 1,
    statement: "r(r(a)) = r(a)",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a]) => same(s, s.reduce.apply(s.reduce.apply(a)), s.reduce.apply(a)),
  }),
  memberAgrees: law<"normal-subgroup", 1>({
    name: "memberAgrees",
    level: "normal-subgroup",
    arity: 1,
    statement: "a is a member exactly when r(a) = r(e)",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a]) => s.member.apply(a) === same(s, s.reduce.apply(a), s.reduce.apply(s.group.identity.value)),
  }),
  congruentLeft: law<"normal-subgroup", 2>({
    name: "congruentLeft",
    level: "normal-subgroup",
    arity: 2,
    statement: "r(a · b) = r(r(a) · b)",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => {
      const { reduce, group } = s;
      return same(s, reduce.apply(group.op.apply(a, b)), reduce.apply(group.op.apply(reduce.apply(a), b)));
    },
  }),
  congruentRight: law<"normal-subgroup", 2>({
    name: "congruentRight",
    level: "normal-subgroup",
    arity: 2,
    statement: "r(a · b) = r(a · r(b))",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => {
      const { reduce, group } = s;
      return same(s, reduce.apply(group.op.apply(a, b)), reduce.apply(group.op.apply(a, reduce.apply(b))));
    },
  }),
  absorbsRight: law<"ideal", 2>({
    name: "absorbsRight",
    level: "ideal",
    arity: 2,
    statement: "r(a × b) = r(r(a) × b)",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => {
      const { reduce } = s;
      const mul = s.ring.multiplicative.op.apply;
      return same(s, reduce.apply(mul(a, b)), reduce.apply(mul(reduce.apply(a), b)));
    },
  }),
  absorbsLeft: law<"ideal", 2>({
    name: "absorbsLeft",
    level: "ideal",
    arity: 2,
    statement: "r(a × b) = r(a × r(b))",
    preservedByProduct: false,
    preservedByQuotient: false,
    check: (s, [a, b]) => {
      const { reduce } = s;
      const mul = s.ring.multiplicative.op.apply;
      return same(s, reduce.apply(mul(a, b)), reduce.apply(mul(a, reduce.apply(b))));
    },
  }),
  mapClosed: lawOver<AnyMap, readonly [unknown]>({
    name: "mapClosed",
    level: "structure-map",
    arity: 1,
    statement: "f(a) is in the carrier of the target",
    sources: (s) => [s.source.carrier],
    check: (s, [a]) => s.target.carrier.contains(s.map.apply(a)),
  }),
  keepsOperations: lawOver<AnyMap, readonly [unknown, unknown]>({
    name: "keepsOperations",
    level: "structure-map",
    arity: 2,
    statement: "f(a · b) = f(a) · f(b), for each shared operation",
    sources: (s) => [s.source.carrier, s.source.carrier],
    check: (s, [a, b]) => {
      const f = s.map.apply;
      return sharedOperations(s.source, s.target).operations.every(([from, to]) => same(s.target, f(from.apply(a, b)), to.apply(f(a), f(b))));
    },
  }),
  keepsIdentities: lawOver<AnyMap, readonly []>({
    name: "keepsIdentities",
    level: "structure-map",
    arity: 0,
    statement: "f(e) = e, for each shared identity",
    sources: () => [],
    check: (s) => sharedOperations(s.source, s.target).identities.every(([from, to]) => same(s.target, s.map.apply(from.value), to.value)),
  }),
  keepsInverses: lawOver<AnyMap, readonly [unknown]>({
    name: "keepsInverses",
    level: "structure-map",
    arity: 1,
    statement: "f(a⁻¹) = f(a)⁻¹, for each shared inverse",
    sources: (s) => [s.source.carrier],
    check: (s, [a]) =>
      sharedOperations(s.source, s.target).inverses.every(([from, to]) => same(s.target, s.map.apply(from.apply(a)), to.apply(s.map.apply(a)))),
  }),
  keepsOrder: lawOver<AnyMap, readonly [unknown, unknown]>({
    name: "keepsOrder",
    level: "structure-map",
    arity: 2,
    statement: "a ≤ b gives f(a) ≤ f(b), for each shared order",
    sources: (s) => [s.source.carrier, s.source.carrier],
    check: (s, [a, b]) =>
      sharedOperations(s.source, s.target).orders.every(([from, to]) => !from.apply(a, b) || to.apply(s.map.apply(a), s.map.apply(b))),
  }),
  keepsOperationsWithin: lawOver<AnyMap, readonly [unknown, unknown]>({
    name: "keepsOperationsWithin",
    level: "structure-map",
    arity: 2,
    statement: "f(a · b) ⊑ f(a) · f(b), for each shared operation and the order ⊑ of the field within",
    needs: ["within"],
    sources: (s) => [s.source.carrier, s.source.carrier],
    check: (s, [a, b]) => {
      const f = s.map.apply;
      return sharedOperations(s.source, s.target).operations.every(([from, to]) => s.within?.apply(f(from.apply(a, b)), to.apply(f(a), f(b))) === true);
    },
  }),
  injective: lawOver<AnyMap, readonly [unknown, unknown]>({
    name: "injective",
    level: "structure-map",
    arity: 2,
    statement: "f(a) = f(b) gives a = b, and the way back of f(a) gives a",
    needs: ["back"],
    sources: (s) => [s.source.carrier, s.source.carrier],
    check: (s, [a, b]) => {
      const image = s.map.apply(a);
      if (same(s.target, image, s.map.apply(b)) && !same(s.source, a, b)) return false;
      // Two samples with one image are rare. The way back makes the test sharp: it must give each sample again.
      const back = s.back?.apply(image);
      return back !== undefined && same(s.source, back, a);
    },
  }),
  encodesToJson: lawOver<Codec<any>, readonly [unknown]>({
    name: "encodesToJson",
    level: "codec",
    arity: 1,
    statement: "encode(a) is plain JSON: its text gives it back",
    sources: (s) => [s.carrier],
    check: (s, [a]) => {
      const json = s.encode.apply(a);
      return json !== undefined && structuralEquals(throughJson(json), json);
    },
  }),
  decodesBack: lawOver<Codec<any>, readonly [unknown]>({
    name: "decodesBack",
    level: "codec",
    arity: 1,
    statement: "decode(encode(a)) = a, through the text of JSON",
    sources: (s) => [s.carrier],
    check: (s, [a]) => {
      const back = s.decode.apply(throughJson(s.encode.apply(a)));
      return back.tag === "ok" && same(s, back.value, a);
    },
  }),
  refusesForeign: lawOver<Codec<any>, readonly [unknown]>({
    name: "refusesForeign",
    level: "codec",
    arity: 1,
    statement: "decode(x) is an error for each foreign value x",
    sources: (s) => [foreignValues(s)],
    check: (s, [x]) => s.decode.apply(x).tag === "err",
  }),
  actionClosed: lawOver<AnyAction, readonly [unknown, unknown]>({
    name: "actionClosed",
    level: "action",
    arity: 2,
    statement: "g • p is in the carrier",
    sources: (s) => [s.actor.carrier, s.carrier],
    check: (s, [g, p]) => s.carrier.contains(s.act.apply(g, p)),
  }),
  actionIdentity: lawOver<AnyAction, readonly [unknown]>({
    name: "actionIdentity",
    level: "action",
    arity: 1,
    statement: "e • p = p",
    sources: (s) => [s.carrier],
    check: (s, [p]) => same(s, s.act.apply(s.actor.identity.value, p), p),
  }),
  actionAssociative: lawOver<AnyAction, readonly [unknown, unknown, unknown]>({
    name: "actionAssociative",
    level: "action",
    arity: 3,
    statement: "(g · h) • p = g • (h • p)",
    sources: (s) => [s.actor.carrier, s.actor.carrier, s.carrier],
    check: (s, [g, h, p]) => same(s, s.act.apply(s.actor.op.apply(g, h), p), s.act.apply(g, s.act.apply(h, p))),
  }),
  actionDistributive: lawOver<AnyAction, readonly [unknown, unknown, unknown]>({
    name: "actionDistributive",
    level: "action",
    arity: 3,
    statement: "g • (p + q) = (g • p) + (g • q), for the operation of the field over",
    needs: ["over"],
    sources: (s) => [s.actor.carrier, s.carrier, s.carrier],
    check: (s, [g, p, q]) => {
      const act = s.act.apply;
      const add = s.over?.op.apply;
      return add !== undefined && same(s, act(g, add(p, q)), add(act(g, p), act(g, q)));
    },
  }),
  injectClosed: lawOver<TaggedSum<any>, readonly [CaseValue]>({
    name: "injectClosed",
    level: "sum",
    arity: 1,
    statement: "the way in of each case gives a member",
    sources: (s) => [caseValues(s)],
    check: (s, [{ tag, value }]) => s.carrier.contains(caseOf(s, tag).inject(value)),
  }),
  tagReads: lawOver<TaggedSum<any>, readonly [CaseValue]>({
    name: "tagReads",
    level: "sum",
    arity: 1,
    statement: "the tag of a member is the case that made it",
    sources: (s) => [caseValues(s)],
    check: (s, [{ tag, value }]) => s.tagOf.apply(caseOf(s, tag).inject(value)) === tag,
  }),
  projectInjects: lawOver<TaggedSum<any>, readonly [CaseValue]>({
    name: "projectInjects",
    level: "sum",
    arity: 1,
    statement: "out(in(p)) = p, for each case",
    sources: (s) => [caseValues(s)],
    check: (s, [{ tag, value }]) => {
      const { carrier, inject, project } = caseOf(s, tag);
      return carrier.equals(project(inject(value)), value);
    },
  }),
  injectProjects: lawOver<TaggedSum<any>, readonly [unknown]>({
    name: "injectProjects",
    level: "sum",
    arity: 1,
    statement: "in(out(a)) = a, for the case of the tag of a",
    sources: (s) => [s.carrier],
    check: (s, [a]) => {
      const { inject, project } = caseOf(s, s.tagOf.apply(a));
      return same(s, inject(project(a)), a);
    },
  }),
  setClosed: lawOver<AnyLens, readonly [unknown, unknown]>({
    name: "setClosed",
    level: "lens",
    arity: 2,
    statement: "set(s, a) is in the carrier",
    sources: (s) => [s.carrier, s.focus],
    check: (s, [whole, part]) => s.carrier.contains(s.set.apply(whole, part)),
  }),
  getOfSet: lawOver<AnyLens, readonly [unknown, unknown]>({
    name: "getOfSet",
    level: "lens",
    arity: 2,
    statement: "get(set(s, a)) = a",
    sources: (s) => [s.carrier, s.focus],
    check: (s, [whole, part]) => s.focus.equals(s.get.apply(s.set.apply(whole, part)), part),
  }),
  setOfGet: lawOver<AnyLens, readonly [unknown]>({
    name: "setOfGet",
    level: "lens",
    arity: 1,
    statement: "set(s, get(s)) = s",
    sources: (s) => [s.carrier],
    check: (s, [whole]) => same(s, s.set.apply(whole, s.get.apply(whole)), whole),
  }),
  setOfSet: lawOver<AnyLens, readonly [unknown, unknown, unknown]>({
    name: "setOfSet",
    level: "lens",
    arity: 3,
    statement: "set(set(s, a), b) = set(s, b)",
    sources: (s) => [s.carrier, s.focus, s.focus],
    check: (s, [whole, first, second]) => same(s, s.set.apply(s.set.apply(whole, first), second), s.set.apply(whole, second)),
  }),
  mapIdentity: lawOver<AnyFunctor, readonly [unknown]>({
    name: "mapIdentity",
    level: "functor",
    arity: 1,
    statement: "map(c, id) = c",
    sources: (s) => [s.carrier],
    check: (s, [c]) => same(s, s.map.apply(c, (a: unknown) => a), c),
  }),
  mapComposition: lawOver<AnyFunctor, readonly [unknown, Mapping<any, any>, Mapping<any, any>]>({
    name: "mapComposition",
    level: "functor",
    arity: 3,
    statement: "map(map(c, f), g) = map(c, a ↦ g(f(a)))",
    sources: (s) => [s.carrier, listed(s.functions), listed(s.functions)],
    check: (s, [c, f, g]) => same(s, s.map.apply(s.map.apply(c, f.apply), g.apply), s.map.apply(c, (a: unknown) => g.apply(f.apply(a)))),
  }),
  unitLeft: lawOver<AnyMonad, readonly [unknown, Mapping<any, any>]>({
    name: "unitLeft",
    level: "monad",
    arity: 2,
    statement: "flatMap(of(a), k) = k(a)",
    sources: (s) => [s.element, listed(s.arrows)],
    check: (s, [a, k]) => same(s, s.flatMap.apply(s.of.apply(a), k.apply), k.apply(a)),
  }),
  unitRight: lawOver<AnyMonad, readonly [unknown]>({
    name: "unitRight",
    level: "monad",
    arity: 1,
    statement: "flatMap(c, of) = c",
    sources: (s) => [s.carrier],
    check: (s, [c]) => same(s, s.flatMap.apply(c, (a: unknown) => s.of.apply(a)), c),
  }),
  flatMapAssociative: lawOver<AnyMonad, readonly [unknown, Mapping<any, any>, Mapping<any, any>]>({
    name: "flatMapAssociative",
    level: "monad",
    arity: 3,
    statement: "flatMap(flatMap(c, k), h) = flatMap(c, a ↦ flatMap(k(a), h))",
    sources: (s) => [s.carrier, listed(s.arrows), listed(s.arrows)],
    check: (s, [c, k, h]) => {
      const bind = s.flatMap.apply;
      return same(s, bind(bind(c, k.apply), h.apply), bind(c, (a: unknown) => bind(k.apply(a), h.apply)));
    },
  }),
  mapAgrees: lawOver<AnyMonad, readonly [unknown, Mapping<any, any>]>({
    name: "mapAgrees",
    level: "monad",
    arity: 2,
    statement: "map(c, f) = flatMap(c, a ↦ of(f(a)))",
    sources: (s) => [s.carrier, listed(s.functions)],
    check: (s, [c, f]) => same(s, s.map.apply(c, f.apply), s.flatMap.apply(c, (a: unknown) => s.of.apply(f.apply(a)))),
  }),
};

/** The names of the laws, in the order of the catalog. */
export const LAW_NAMES: readonly LawName[] = Object.values(LAWS).map((entry) => entry.name);
