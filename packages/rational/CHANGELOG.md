# @mark1russell7/rational

## 0.1.9

### Patch Changes

- Updated dependencies [52ef116]
  - @mark1russell7/integer@0.1.5

## 0.1.8

### Patch Changes

- ae38d05: The new entry `/structure` gives the type of the package as data: the domain, the way to JSON and back, and the structures with their laws. Integer has a ring and a lattice, rational has a field, a lattice and the maps from the integers, and linear has the vectors with the map of a matrix. The document `docs/TYPE-LIBRARIES.md` of the repository has the form.
- Updated dependencies [ae38d05]
  - @mark1russell7/integer@0.1.4

## 0.1.7

### Patch Changes

- 6d37cea: The fields of the records `Rational`, `SignResult` and `SegmentIntersection` have a text each. A tool that is made from the types of the package shows these texts to its user. The behaviour does not change.

## 0.1.6

### Patch Changes

- Updated dependencies
  - @mark1russell7/integer@0.1.3

## 0.1.5

### Patch Changes

- Updated dependencies [c431581]
  - @mark1russell7/integer@0.1.2

## 0.1.4

### Patch Changes

- 7896731: `gcd` is the `gcd` of `@mark1russell7/integer`, and this package exports it again. The signature and the results do not change: the divisor of `|a|` and `|b|`, not negative, and 0 for 0 and 0. `@mark1russell7/integer` is a new dependency.

## 0.1.3

### Patch Changes

- 0bb144b: The new record `RATIONAL_RING` holds the rationals as a ring with an order, for a generic calculation.

## 0.1.2

### Patch Changes

- daa05bc: The package exports `gcd`.

## 0.1.1

### Patch Changes

- a6870c7: The new function `root` gives the `k`-th root of a rational when it is rational. The new function `integerRoot` gives the floor of the `k`-th root of an integer.

## 0.1.0

### Minor Changes

- d6b0f35: The first version: exact rationals over `bigint`. They come from the rationals of `@mark1russell7/quantity`, with the same names. The new functions are `fromFloat`, `abs`, `inverse`, `compare`, `equals`, `sign` and `toString`. `toNumber` rounds the exact value one time.
