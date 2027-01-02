---
"@mark1russell7/predicates": minor
---

The moved points have an exact form and a segment test, and a bad input has a name. MINOR: before 1.0.0, a breaking change raises MINOR, and `locateInRings` now refuses some rings that had an answer before.

- The new function `orient2dShiftedExact` gives the sign of the exact stage alone, as `orient2dExact` does.
- The new function `onSegmentShifted` tells if a point is on a closed segment that moves by a translation.
- `compareShifted` gives the exact sign when the move is near the largest float. Before this change it gave 0 for some different numbers.
- `locateInRings` examines each position. Before this change, a bad position after an edge with the point gave `"boundary"`.
- The error for an input that is not finite names the input, for example `cy` or `rings[0][3][0]`.
- `orient2dShifted` gives the stage `filter` for two equal points `a` and `b`, as `orient2d` does.
- `orient2dShiftedSign` makes no object for an input that the filter decides.
