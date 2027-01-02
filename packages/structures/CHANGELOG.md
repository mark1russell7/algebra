# @mark1russell7/structures

## 0.3.1

### Patch Changes

- Updated dependencies [31383ef]
- Updated dependencies [31383ef]
  - @mark1russell7/rational@0.2.0
  - @mark1russell7/integer@0.1.6

## 0.3.0

### Minor Changes

- 52ef116: The type `Decoded` has one declaration, in `@mark1russell7/integer/structure`. The entry `/catalog` of `@mark1russell7/structures` exports it from there, and its copy goes. The form of the type does not change, so no caller changes its code. The version of `@mark1russell7/structures` is MINOR, because the API check cannot compare a type of another package. By the version rule, this MINOR has breaking changes, but no known caller breaks.

### Patch Changes

- Updated dependencies [52ef116]
  - @mark1russell7/integer@0.1.5
  - @mark1russell7/rational@0.1.9

## 0.2.0

### Minor Changes

- dd430da: The catalog gets records, codecs of unions, lenses and finite sets. The function `record` gives the structure of a record from one structure for each field: it has the highest level that all fields have, also in the types. The function `recordType` gives the domain, the shared structures and one lens for each field. The function `sumCodec` gives the codec of a union. The function `match` refuses a tag with no function, also the tag `constructor`, which each object inherits. The function `choice` makes a finite set from a list of names, with an order, the next value and the value before. The booleans are one example, and they get the not and its laws.
  
  Two changes can break a caller. The function `match` takes only own functions of its handlers. The type `Level` has the new levels `lens`, `boolean-algebra` and `choice`, and a bounded lattice can have the last two.

## 0.1.1

### Patch Changes

- ae38d05: The catalog gets homomorphisms, codecs, actions, sums with a tag, functors and monads. Each has its laws. The functions `checkPackage` and `assertPackage` of `/catalog` check the entry `/structure` of a package. That entry gives a type as data: its domain, its codecs, its structures and its maps.
- Updated dependencies [ae38d05]
  - @mark1russell7/integer@0.1.4
  - @mark1russell7/rational@0.1.8

## 0.1.0

### Minor Changes

- The first version for npm.
  - The core entry has the interfaces `Semigroup`, `Monoid`, `Group`, `Order`, `Lattice`, `BoundedLattice`, `Functor` and `Monad`. It also has standard instances and helpers, and it imports no package.
  - The entry `/laws` tests the laws of an instance on seeded samples. A wrong instance fails, and the report names the law, the seed and the values.
  - The entry `/catalog` has the structures as data: their claims, their levels, their refutations and their constructions.
