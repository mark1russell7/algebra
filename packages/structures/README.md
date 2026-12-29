# @mark1russell7/structures

This package is the home of the algebraic structures for each repository (roadmap items A9 and A25). It has plain interfaces, the structures as data, and the checks of their laws.

```sh
npm install @mark1russell7/structures
```

The package has ES modules and their types, and it has no side effects. It needs Node 22 or later, or a browser. It has three entries.

| Entry | Contents | Imports |
| --- | --- | --- |
| `@mark1russell7/structures` | The core: plain interfaces, standard instances and helpers | none |
| `@mark1russell7/structures/laws` | The law checks of the interfaces of the core | `@mark1russell7/rigor-generators` |
| `@mark1russell7/structures/catalog` | The structures as data, with their claims, their levels, their constructions and the check of a type library | `@mark1russell7/integer`, `@mark1russell7/rational`, `@mark1russell7/rigor-generators` |

## The core

An interface of the core has only its operations. A value of a repository is an instance with no adapter.

| Interface | Operations | Laws |
| --- | --- | --- |
| `Semigroup<T>` | `combine(a, b)` | associativity |
| `Monoid<T>` | `combine`, `empty` | associativity, left and right identity |
| `Group<T>` | `combine`, `empty`, `invert(a)` | the laws of a monoid, left and right inverse |
| `Order<T>` | `compare(a, b)`: only its sign has a meaning | a total order, an antisymmetric sign, zero only for equal values |
| `Lattice<T>` | `meet(a, b)`, `join(a, b)` | each one commutative, associative and idempotent, and each one absorbs the other |
| `BoundedLattice<T>` | `meet`, `join`, `top`, `bottom` | the laws of a lattice, and the identities of the meet and the join |
| `Functor<F>` | `map(fa, f)` | identity and composition |
| `Monad<F>` | `map`, `of(a)`, `flatMap(fa, f)` | left and right identity, associativity of `flatMap` |

The instances:

- Numbers: `sumMonoid`, `productMonoid`, `minMonoid`, `maxMonoid`, `numberOrder` and `numberLattice`.
- Bigints: `bigintSum`, `bigintProduct` and `bigintOrder`.
- Booleans: `allMonoid`, `anyMonoid`, `xorGroup`, `booleanOrder` and `booleanLattice`.
- Strings: `stringMonoid` and `stringOrder`.
- Lists: `arrayMonoid()`, `sortedUnionMonoid(order)`, `sortedSetLattice(order)` and `arrayMonad`.
- Any type: `firstSemigroup()` and `lastSemigroup()`.

The number instances are exact on the safe integers only. On other doubles, the rounding of `+` and `*` breaks the associativity. A test of the laws finds this.

The helpers are `fold`, `foldMap`, `pairMonoid`, `structMonoid`, `recordMonoid`, `dualSemigroup`, `dualMonoid`, `orderingOf`, `reverseOrder`, `orderBy`, `thenOrder`, `minSemigroup`, `maxSemigroup` and `latticeOfOrder`.

```ts
import { fold, recordMonoid, sumMonoid } from "@mark1russell7/structures";

fold(recordMonoid(sumMonoid), [{ add: 2 }, { add: 1, mul: 4 }]);
// { add: 3, mul: 4 }
```

### Functor and monad

TypeScript has no type parameter of a higher kind. Thus a type constructor has a name in the registry `Kinds`. The registry has `Array`. A package adds its own constructor with an augmentation:

```ts
import type { Functor } from "@mark1russell7/structures";

declare module "@mark1russell7/structures" {
  interface Kinds<A> {
    readonly Optional: Optional<A>;
  }
}

export const optionalFunctor: Functor<"Optional"> = { map };
```

## The law checks

A check tests each law of an instance on seeded samples, and gives one report for each law. The same seed gives the same samples on each platform. `assertLaws` throws with the law, the seed and the first failing values.

```ts
import { sumMonoid } from "@mark1russell7/structures";
import { assertLaws, checkMonoid } from "@mark1russell7/structures/laws";

assertLaws(checkMonoid(sumMonoid, { sample: (random) => random.int(-1000, 1000) }, { commutative: true }));
```

The checks are `checkSemigroup`, `checkMonoid`, `checkGroup`, `checkOrder`, `checkLattice`, `checkBoundedLattice`, `checkFunctor` and `checkMonad`. Each check uses the runner of the catalog. A small finite set, given in `elements`, gets each tuple and not samples.

## The catalog

The rest of this file tells the entry `@mark1russell7/structures/catalog`.

## A structure is data

A structure names its carrier, its operations and the laws that it claims. A consumer lists them with no call of an operation.

```ts
import { describe, DOUBLE_ADD } from "@mark1russell7/structures/catalog";

describe(DOUBLE_ADD);
// { name: "double (+)", level: "unital-magma", claims: ["closed", "commutative", "leftIdentity", "rightIdentity"],
//   refuted: [{ law: "associative", note: "(0.1 + 0.2) + 0.3 is 0.6000000000000001, and 0.1 + (0.2 + 0.3) is 0.6" }], ... }
```

`describe` gives JSON. `CATALOG` lists the instances, `describeCatalog()` gives their descriptions, and `describeLaws()` gives the laws.

## The levels

Each level adds to the level below. The types state this, so a `Group<T>` is assignable to a `Monoid<T>`. The table `LEVELS` states the same reduction as data, and `conforms` compares a structure with the table.

| Level | Adds |
| --- | --- |
| `magma` | a carrier, one operation and closure |
| `semigroup` | associativity |
| `unital-magma` | an identity |
| `monoid` | both of these |
| `group` | an inverse |
| `ring` | an additive commutative group, a multiplicative monoid and distributivity |
| `field` | a commutative multiplication, and a group of units: the values that are not zero |
| `order` | a relation that is reflexive, antisymmetric and transitive |
| `lattice` | a meet and a join: semigroups that agree with the order |
| `bounded-lattice` | an identity for the meet and for the join |
| `boolean-algebra` | a complement for each value, and distributivity |
| `choice` | a finite list with a name for each value, a total order, the next value and the value before |
| `structure-map` | a source, a target and a map between their carriers. It claims or refutes each law of a homomorphism |
| `homomorphism` | the map keeps each operation, identity, inverse and order that the source and the target share |
| `codec` | the way to JSON and back, with the values that the decoder refuses |
| `action` | a monoid that acts on a carrier, and the add that it keeps |
| `sum` | one of some cases, each with a tag |
| `lens` | the read and the change of one part of a value |
| `functor` | `map`, with the identity and the composition |
| `monad` | `of` and `flatMap`, with the two unit laws and the associative law |

## The check of a type library

A type library gives its type as data in an entry `/structure`: the domain, the codecs, the structures and the maps. `checkPackage(manifest, entry)` examines the form and tests each claimed law. `assertPackage` throws when there is a problem.

The document [The form of a type library](https://github.com/mark1russell7/algebra/blob/main/docs/TYPE-LIBRARIES.md) has the form and one complete example.

## The instances

| Carrier | Instances | Equality |
| --- | --- | --- |
| The rationals | `RATIONAL_FIELD`, `RATIONAL_LATTICE` (no top, no bottom), `RATIONAL_TEXT` (a codec) | exact |
| The integers modulo `n` | `integersMod(n)` (a ring), `primeField(p)` (a field) | exact |
| The booleans | `BOOLEAN_RING`, `BOOLEAN_LATTICE`, `BOOLEAN_ALGEBRA`, `BOOLEAN_CHOICE` (a finite set), `BOOLEAN_JSON` (a codec) | exact |
| Lists of names | `SIZE` (small, medium, large) | exact |
| The integers | `INTEGER_RING`, `INTEGER_LATTICE` (no top, no bottom), `INTEGER_TEXT` (a codec) | exact |
| The doubles | `DOUBLE_ADD`, `DOUBLE_MIN`, `DOUBLE_MAX`, `DOUBLE_LATTICE` | `Object.is` |
| Maps, an action, a sum and a monad | `residueMap(n)`, `INTEGER_SCALING`, `OPTIONAL_INTEGER`, `INTEGER_LISTS` | exact |
| Records | `READING` (a record type), with its lattice, its codec and its lenses | exact |

The functions `homomorphism`, `sum` and `listMonad` make your own instances. The data of the integers and the rationals is in the entries `/structure` of their packages.

An instance claims only the laws that hold. The doubles show this:

- Double add is not associative, so `DOUBLE_ADD` is a unital magma, not a monoid. Its field `refuted` has a counterexample, and a test replays it.
- The identity of double add is `-0`. The value `0` fails at `-0`, because `-0 + 0` is `0`.
- Double add has no inverse. A value and its negative give `0`, and the two infinities give `NaN`.
- Min and max are exact on the doubles without `NaN`, with `-0` below `0`. `NaN` is not in that carrier, because it breaks the law of absorption.

## The laws

A law is data: `LAWS` gives its name, its arity, its statement and its check. One runner tests each claimed law of each instance.

```ts
import { checkClaims, primeField } from "@mark1russell7/structures/catalog";

const reports = checkClaims(primeField(7n), { seed: 1, samples: 500 });
reports.filter((report) => report.failure !== null); // []
```

The runner walks the parts of a structure too. A carrier with a list of elements gets each tuple when the count is not more than `samples`. Other carriers get seeded samples from `@mark1russell7/rigor-generators`. The variable `STRUCTURE_SAMPLES` sets the count for a long run of the tests in CI.

## The product

`product(a, b)` acts on each side of a pair. It claims exactly the laws that both factors claim and that a product preserves.

- The product of two fields is a ring. The pair `(1, 0)` has no inverse.
- The product of two total orders is a partial order. The pairs `(1, 0)` and `(0, 1)` are not comparable.
- The product of `RATIONAL_MUL` and `DOUBLE_ADD` is a unital magma, because one factor does not claim associativity.

## Records

`record(name, fields)` is the product with a name for each part. It takes one structure for each field, and each operation acts on each field.

The result has the highest level that all fields have. The types state the same level, so the compiler refuses the inverse of a record when one field has none.

```ts
import { BOOLEAN_AND, INTEGER_ADD, RATIONAL_ADD, record } from "@mark1russell7/structures/catalog";

record("point", { x: RATIONAL_ADD, y: RATIONAL_ADD }).inverse; // a group has an inverse
record("reading", { count: INTEGER_ADD, final: BOOLEAN_AND }).inverse; // an error of the compiler: this is a monoid
```

- `recordType(name, fields)` takes types, not structures. A type of a field is its domain and its structures by name. The record gets each name that all fields have, and only these.
- Its field `lenses` has one lens for each field. A lens reads the field with `get` and makes a changed record with `set`. It obeys the three laws of a lens, and the old record keeps its values.
- A record of codecs is a codec. The JSON has one entry for each field. The decoder refuses a missing field, a field too many and a wrong value.
- A field can have the name `__proto__` or `constructor`. It goes to JSON and back as each other field does.
- A record of fields of two families, for example an order and a group, throws a `TypeError`. Its type is `AnyStructure`, so the compiler refuses each operation of the result.
- A record type is the type of a field too, so records nest.

`READING` is one complete record type. Its fields share a lattice and a codec. One field has no add, so the record has none.

## Unions

`sum(name, cases)` makes the union of some carriers. Each value has the tag of its case. `match(member, handlers)` applies the function of the case, and the compiler refuses a missing case.

```ts
import { match, type OptionalInteger } from "@mark1russell7/structures/catalog";

const show = (value: OptionalInteger): string => match(value, { none: () => "none", some: (n) => `${n}` });
show({ tag: "some", value: 7n }); // "7"
match(value, { none: () => "none" }); // an error of the compiler: the case `some` has no function
```

- `sumCodec(union, codecs)` takes one codec for each case. The JSON has the fields `tag` and `value`. The decoder refuses a tag with no case, and its error lists the cases.
- `match` throws a `RangeError` for a tag with no function, also for the tag `constructor`, which each object inherits.

## Finite sets

`choice(name, names)` makes a finite set from a list of names, for example the options of a select field. The order is the order of the list. The type of a value is the union of the names.

```ts
import { choice } from "@mark1russell7/structures/catalog";

const size = choice("size", ["small", "medium", "large"]);
size.next.apply("small"); // "medium"
size.previous.apply("small"); // undefined
size.names.decode.apply("huge"); // { tag: "err", error: '"huge" is not a name of size: small, medium, large' }
```

- The meet of two values is the first of the two in the list, and the join is the second.
- The next value of the last value is `undefined`. The value before the first value is `undefined` too.
- `finiteSet(name, [[name, value], …])` gives each name its own value. A value is a text, a boolean, a `bigint` or `null`.
- An empty list, and a name or a value that is there two times, throw a `RangeError`.
- A record of finite sets is a bounded lattice. It has no next value, because two lists have no one next pair.

The booleans are one example: `BOOLEAN_CHOICE` has the names `false` and `true`. The first of two booleans is their and, and the second is their or. `BOOLEAN_ALGEBRA` adds the not, with its laws.

## Constructions

A construction takes structures and gives a structure. Its field `construction` names its inputs, and its evidence when it has evidence. The runner and `conforms` walk the inputs too. `describe` gives them as JSON.

A construction claims a law only when the laws of its inputs give that law. A carrier that is not exact gets no construction: `requireExact` stops it with a `TypeError`.

### Quotients

An ideal or a normal subgroup is data. It has a test of membership and a map to the canonical representative of a coset. Its carrier is the whole input, so the laws of congruence get all values and not only the representatives.

```ts
import { checkClaims, integerIdeal, listedIdeal, quotientRing, integersMod } from "@mark1russell7/structures/catalog";

quotientRing(integerIdeal(6n)); // agrees with integersMod(6n)
quotientRing(listedIdeal(integersMod(12n), [0n, 4n, 8n])); // agrees with integersMod(4n)
checkClaims(quotientRing(listedIdeal(integersMod(6n), [0n, 2n, 3n]))); // fails with an argument
```

- `idealOf` and `normalSubgroupOf` take a definition and check nothing. The runner does the check. This is how a forged ideal stays visible.
- The integers are a normal subgroup of the rationals, so `RATIONALS_MOD_INTEGERS` passes. The same set as an ideal fails the laws of absorption, with two arguments.
- The set `{0, x}` of the field of 4 elements is not an ideal, but its representatives pass their own laws. Only the walk of the inputs finds this failure.
- A quotient keeps the laws with the flag `preservedByQuotient`. It does not keep `noZeroDivisors`: 2 and 3 are zero divisors of `Z/(6)`.
- `quotientRing` does not claim a field. A field comes from `extendFinite` or `extendRationals`.

### Polynomial rings

`polynomialRing(ring)` gives the polynomials in one variable over a ring. A value is a list of coefficients, the constant first, with no zero at the end. This form is canonical, so the equality is exact.

- The result claims commutativity only when the multiplication of the coefficients claims it.
- It claims `noZeroDivisors` only over a field, or over a ring that claims this law.
- It does not keep `idempotent`: over the booleans, the square of `x + 1` is `x^2 + 1`.
- The polynomials over a field are a ring. The polynomial `x` has no inverse.

`polynomialIdeal(ring, modulus)` gives the multiples of a monic polynomial, over any commutative ring. `@algebra/polynomial` is a different package: it is a symbolic evaluator of expression documents.

### Field extensions

`extendFinite(field, modulus)` and `extendRationals(modulus, prime?)` give a ring, a field or `null`, and the evidence. These functions decide irreducibility. A caller cannot give the verdict.

| Method | Base | Tells | Limit |
| --- | --- | --- | --- |
| `trial-division` | a field with a list | irreducible or reducible | at most `SEARCH_LIMIT` divisors |
| `rational-root` | the rationals | reducible at each degree with a root, irreducible to degree 3 | outer coefficients to `ROOT_TEST_LIMIT` |
| `eisenstein` | the rationals | irreducible | the function examines the prime that the caller gives |
| `none` | either | `unknown` | the result is a ring with no claim of a field |

- A reducible modulus gives a ring and a refutation of `noZeroDivisors`, and a test replays it.
- The polynomial `x^4 + 4` has no rational root, but it is `(x^2 + 2x + 2)(x^2 - 2x + 2)`. So the verdict at degree 4 with no prime is `unknown`.
- The verdict `unknown` also applies to `x^4 + 1`, which is irreducible. The method is sound, and it is not complete.

### Limits

- Claims over an infinite carrier rest on samples and on the laws of the inputs. They are not proofs.
- Sampled polynomials stop at degree `SAMPLE_DEGREE`. A modulus of a higher degree gets samples of a lower degree only.
- The ideals with a ready form are the integer ideals, the multiples of a monic polynomial, and the listed ideals.
- The base of an extension is the rationals or a field with a list.
- `product` records no `construction` yet.
