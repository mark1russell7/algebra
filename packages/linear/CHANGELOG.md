# @mark1russell7/linear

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
