# @mark1russell7/structures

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
