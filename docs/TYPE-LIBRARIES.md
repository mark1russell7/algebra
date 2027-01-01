# The form of a type library

A type library is a package that gives a type, for example the rationals. Its entry `/structure` gives the type as data: the domain, the way to JSON and back, the structures and the maps. Each part claims its laws, and one check tests them all.

The form has three uses:

- A reader sees which laws a type has, and which laws it does not have.
- A generic function takes the structure of a type as its input. It needs no code for one type alone.
- A wrong operation fails a test, with the seed and the values of the failure.

The types of the form are in `@mark1russell7/structures/catalog`. That entry also has the check.

## The entry

The entry `/structure` exports the list `TYPES`. It exports each domain, structure, codec and map with a name too. Each entry of `TYPES` has five fields.

| Field | Contents | Rule |
| --- | --- | --- |
| `name` | The name of the type in TypeScript | |
| `domain` | A `Carrier`: the values, their equality, their text and a sampler with a seed | Two values with different texts are not equal |
| `codecs` | The ways to JSON and back | At least one has the domain as its carrier |
| `structures` | The structures of the type | At least one has the domain as its carrier |
| `maps` | The maps to and from other types | The list can be empty |

A level is the name of a kind of structure. The type of each level is an interface. The table `LEVELS` gives the same levels as data.

| Level | Fields | Laws |
| --- | --- | --- |
| `magma` to `bounded-lattice` | the operations of one carrier | the laws in the README of `@mark1russell7/structures` |
| `boolean-algebra` | the fields of a `bounded-lattice`, and `complement` | the meet of a value and its complement is the bottom, and their join is the top |
| `choice` | the fields of a `bounded-lattice`, and `next`, `previous`, `names` | `next` gives the nearest value above, and `previous` gives the nearest value below |
| `codec` | `encode`, `decode`, `foreign` | the result of `encode` is JSON, `decode` gives the value back, and `decode` refuses each foreign value |
| `homomorphism` | `source`, `target`, `map` | the map keeps each operation, identity, inverse and order that the two structures share |
| `structure-map` | the same fields | the map stays in the target. It claims or refutes each other law of a homomorphism |
| `action` | `actor`, `act`, `over` | the identity does nothing, and two steps are one step of the product. With `over`, the action keeps the add |
| `sum` | `cases`, `tagOf` | each value has the tag of its case, and a case gives its value back |
| `lens` | `focus`, `get`, `set` | a changed part reads back, an unchanged part changes nothing, and the last of two changes stays |
| `functor` | `map`, `functions` | `map` keeps the identity and the composition |
| `monad` | `of`, `flatMap`, `element`, `arrows` | the two unit laws, the associative law, and `map` agrees with `flatMap` |

A map with the field `back` can claim `injective`. Then `back` gives each source value again, so the map has no loss.

## A law that does not hold

Do not claim a law that does not hold. Put it in the field `refuted`, with the values that break it and a note. The check examines that the values do break the law.

- The add of the doubles is not associative. So `DOUBLE_ADD` is a unital magma, and it refutes `associative`.
- A map that rounds is a `structure-map`. It refutes each law that the rounding breaks.
- A map into intervals can claim `keepsOperationsWithin`. The exact result is then inside the computed result.

## How to write the entry

1. Write `src/structure.ts`, and export each part and `TYPES`.
2. Put `"./structure"` in the field `exports`, in `publishConfig.exports` and in the entries of the build.
3. Import the types of the form with `import type`. Put `@mark1russell7/structures` in `devDependencies`. The build copies the types into the declarations.
4. Use one text for each value in the codec. The decoder refuses each other text.
5. Put the values that the decoder must refuse in `foreign`. Use values that are near a correct value.
6. Write the test of the package:

```ts
import { assertPackage, checkPackage } from "@mark1russell7/structures/catalog";
import manifest from "../package.json" with { type: "json" };
import * as entry from "./structure.ts";

assertPackage(checkPackage(manifest, entry));
```

The packages integer, rational and interval are below structures, so they cannot import it. Their entries are plain data with no type of the form. The compiler and the check examine them in the tests of structures.

## The result of a decoder

A decoder gives a `Decoded<T>`: a value, or the reason of a refusal. The type has one declaration, in `@mark1russell7/integer/structure`. Rational, interval and structures import it from there, and `@mark1russell7/structures/catalog` exports it again.

The type has the form of `Result<T, string>` of `@mark1russell7/optional`, but it is not an import of that type. There are two reasons:

- The package integer has no runtime dependency, because its entry `/unit-fractions` runs with no install. One small type is no reason to end this rule.
- The tests of optional use structures. An import in the other direction makes a cycle between the two repositories, and then each release can wait for the other one.

A type test in `packages/structures-procedures` holds that the two types are equal. That package is above all the others, so its import makes no cycle.

## The check

`checkPackage` gives the problems as text, and one report for each law. `assertPackage` throws when there is a problem. The check examines these points:

- The two fields `exports` have the entry `./structure`.
- Each type has the five fields, a codec and a structure on its domain.
- Each sample is a member of the domain and is equal to itself. Two values have the same text only when they are equal.
- Each structure has the operations and the claims of its level.
- Each claimed law holds on seeded samples. A small finite domain gets each tuple.
- Each refutation breaks its law.

The procedure `structures.checkPackage` gives the same report as one typed call. The README of `packages/structures-procedures` tells how to use it.

The check also follows the parts, for example the two sides of a map. Its result over an infinite domain is a test on samples, not a proof.

## A complete example

This library has the hours of a day. Its structure is the add on a clock, and its map gives the hour on a clock face. A test holds that this text and `packages/structures/src/example.test-helper.ts` are the same.

```ts
import type { Carrier, Codec, Commutative, Group, Homomorphism, TypeForm } from "@mark1russell7/structures/catalog";

/** An hour of a day: an integer from 0 to 23. */
export type Hour = number;

const isResidue = (value: unknown, size: number): value is number => Number.isInteger(value) && !Object.is(value, -0) && (value as number) >= 0 && (value as number) < size;

/** The integers from 0 to `size - 1`. The runner examines each tuple of a small list, and samples of a larger list. */
const residues = (name: string, size: number): Carrier<number> => ({
  name,
  description: `the integers from 0 to ${size - 1}`,
  exact: true,
  equals: (a, b) => a === b,
  contains: (a) => isResidue(a, size),
  sample: (random) => random.int(0, size - 1),
  show: (a) => `${a}`,
  elements: Array.from({ length: size }, (_, i) => i),
});

/** The add on a clock face. */
const clock = (name: string, carrier: Carrier<number>, size: number): Commutative<Group<number>> => ({
  level: "group",
  name,
  carrier,
  op: { name: "add", symbol: "+", arity: 2, apply: (a, b) => (a + b) % size },
  identity: { name: "zero", symbol: "0", arity: 0, value: 0 },
  inverse: { name: "neg", symbol: "-", arity: 1, apply: (a) => (size - a) % size },
  claims: {
    closed: true,
    associative: true,
    commutative: true,
    leftIdentity: true,
    rightIdentity: true,
    inverseClosed: true,
    leftInverse: true,
    rightInverse: true,
  },
});

/** The domain of the hours. */
export const HOURS: Carrier<Hour> = residues("hours", 24);

/** The hours under add. 23 + 2 is 1. */
export const HOUR_ADD: Commutative<Group<Hour>> = clock("hours (+)", HOURS, 24);

/** The face of a clock with 12 hours, under add. */
export const FACE_ADD: Commutative<Group<number>> = clock("face (+)", residues("face", 12), 12);

/** An hour as a JSON number. The decoder refuses each other value. */
export const HOUR_JSON: Codec<Hour> = {
  level: "codec",
  name: "hours as numbers",
  carrier: HOURS,
  encode: { name: "encode", symbol: "encode", arity: 1, apply: (a) => a },
  decode: {
    name: "decode",
    symbol: "decode",
    arity: 1,
    apply: (json) => (isResidue(json, 24) ? { tag: "ok", value: json } : { tag: "err", error: "an hour is an integer from 0 to 23" }),
  },
  foreign: [24, -1, 1.5, "7", null],
  claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
};

/** The hour that a clock face shows. The map keeps the add. It has a loss, so it does not claim `injective`. */
export const HOUR_TO_FACE: Homomorphism<Hour, number> = {
  level: "homomorphism",
  name: "hours → face",
  carrier: HOURS,
  source: HOUR_ADD,
  target: FACE_ADD,
  map: { name: "face", symbol: "mod 12", arity: 1, apply: (a) => a % 12 },
  claims: { mapClosed: true, keepsOperations: true, keepsIdentities: true, keepsInverses: true },
};

/** The types of this library. The check of a package reads this list. */
export const TYPES: readonly TypeForm<Hour>[] = [{ name: "Hour", domain: HOURS, codecs: [HOUR_JSON], structures: [HOUR_ADD], maps: [HOUR_TO_FACE] }];
```

The add of a clock with 25 hours in place of 24 fails the check:

```text
hours has 3 problem(s):
hours (+): closed fails (seed 571165330, case 23) at 5, 19
hours (+): leftInverse fails (seed 3417259845, case 2) at 1
hours (+): rightInverse fails (seed 4263580336, case 2) at 1
```

## The libraries of this repository

| Package | Types | What it shows |
| --- | --- | --- |
| `@mark1russell7/integer` | `bigint` | a primitive type: a ring, a lattice and a canonical text |
| `@mark1russell7/rational` | `Rational` | a field, a lattice and the maps from the integers |
| `@mark1russell7/interval` | `Interval` | a rounded type: a sum that is not associative, two lattices and the maps from the rationals |
| `@mark1russell7/linear` | `Vector` | a composite type, built from the parts of the rationals: a group, an action and the map of a matrix |

## Limits

- The form has no type of a higher kind. A functor or a monad has one element type, and its laws use the listed `functions` and `arrows`.
- The check does not find a law that holds and has no claim. It finds only a refutation that holds.
- `keepsOperationsWithin` needs the field `within`, which tells when a value is inside another value.
