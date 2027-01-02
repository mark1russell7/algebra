# @mark1russell7/predicates

## 0.2.0

### Minor Changes

- 31383ef: The moved points have an exact form and a segment test, and a bad input has a name. MINOR: before 1.0.0, a breaking change raises MINOR, and `locateInRings` now refuses some rings that had an answer before.
  
  - The new function `orient2dShiftedExact` gives the sign of the exact stage alone, as `orient2dExact` does.
  - The new function `onSegmentShifted` tells if a point is on a closed segment that moves by a translation.
  - `compareShifted` gives the exact sign when the move is near the largest float. Before this change it gave 0 for some different numbers.
  - `locateInRings` examines each position. Before this change, a bad position after an edge with the point gave `"boundary"`.
  - The error for an input that is not finite names the input, for example `cy` or `rings[0][3][0]`.
  - `orient2dShifted` gives the stage `filter` for two equal points `a` and `b`, as `orient2d` does.
  - `orient2dShiftedSign` makes no object for an input that the filter decides.

## 0.1.9

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.1.8

### Patch Changes

- 6d37cea: The fields of the records `Rational`, `SignResult` and `SegmentIntersection` have a text each. A tool that is made from the types of the package shows these texts to its user. The behaviour does not change.

## 0.1.7

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).
