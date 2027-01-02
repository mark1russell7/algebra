# @mark1russell7/linear

## 0.2.0

### Minor Changes

- 31383ef: Rationals have a limit for decimal texts, a check of their form and a faster sum. MINOR: before 1.0.0, a breaking change raises MINOR, and calls that gave an answer before can now give an error.
  
  - `fromDecimal` refuses a decimal of more than 10,000 digits with a `RangeError`, before it calculates the value. The new option `maxDigits` and the new constant `MAX_DIGITS` set the limit.
  - Each operation refuses a denominator of 0 or less with a `RangeError`. Before this change the answer was wrong with no error.
  - The new function `normalize` gives the rational of a record from other code. The new function `isRational` tells if a record is in lowest terms.
  - `add` and `sub` take the gcd of the two denominators first, so a long sum uses smaller numbers.
  - `toRational` and `vector` of linear read a record `{ n, d }` with `normalize`. Before this change a record that was not in lowest terms gave wrong answers.

### Patch Changes

- 31383ef: Rationals have `fromText`, `min`, `max` and `round`, and the integer root is now a function of integer. PATCH for integer and linear: before 1.0.0, a feature or a fix raises PATCH. MINOR for rational: the text decoder of `/structure` refuses long texts that it accepted before.
  
  - integer: the new functions `bitLength` and `integerRoot`. `gcd`, `lcm` and `extendedGcd` refuse a value that is not a `bigint` with a `TypeError`. Before this change a call with plain numbers had no end.
  - integer: the entry `/structure` exports `SAMPLE_BOUNDS`, the bounds of the draws of its sampler.
  - rational: `fromText` reads a decimal or a quotient of two decimals, so it reads each text of `toString`. `round` gives the even integer for a half.
  - rational: `root` and `integerRoot` give an answer for each large index. Before this change a large index gave an error of the engine.
  - rational: `fromDecimal` reads a long decimal without a gcd, accepts a zero with each exponent, and writes only the start of a bad text in its error.
  - rational: `RATIONAL_TEXT` refuses a numerator or a denominator of more than 10,000 digits.
  - rational: `ZERO` and `ONE` are frozen. `cmp` is deprecated, and version 0.3.0 removes it. Use `compare`.
  - linear: `toRational` reads its texts with `fromText`.
- Updated dependencies [31383ef]
- Updated dependencies [31383ef]
  - @mark1russell7/rational@0.2.0

## 0.1.11

### Patch Changes

- @mark1russell7/rational@0.1.9

## 0.1.10

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.1.9

### Patch Changes

- ae38d05: The new entry `/structure` gives the type of the package as data: the domain, the way to JSON and back, and the structures with their laws. Integer has a ring and a lattice, rational has a field, a lattice and the maps from the integers, and linear has the vectors with the map of a matrix. The document `docs/TYPE-LIBRARIES.md` of the repository has the form.
- Updated dependencies [ae38d05]
  - @mark1russell7/rational@0.1.8

## 0.1.8

### Patch Changes

- Updated dependencies [6d37cea]
  - @mark1russell7/rational@0.1.7

## 0.1.7

### Patch Changes

- @mark1russell7/rational@0.1.6

## 0.1.6

### Patch Changes

- fcfa522: The property tests use fast-check 5. The package is the same.

## 0.1.5

### Patch Changes

- @mark1russell7/rational@0.1.5

## 0.1.4

### Patch Changes

- Updated dependencies [7896731]
  - @mark1russell7/rational@0.1.4

## 0.1.3

### Patch Changes

- 86fecf9: The option `warm` of `solveLexicographic` keeps one tableau for all stages. A later stage starts from the optimal basis of the stage before it, and it has no phase 1. Each stage gives the count of its pivots in the field `pivots`. The default stays the cold solve.
