# @mark1russell7/predicates

Exact geometric predicates for float inputs: the orientation, the in-circle test, the intersection of two segments and the location of a point in rings. Each predicate gives the exact sign. So ties and touches are correct, and the common case is cheap.

```sh
npm install @mark1russell7/predicates
```

```ts
import { classifySegments, locateInRings, orient2d } from "@mark1russell7/predicates";

orient2d(0, 0, 1, 0, 0, 1);                 // { sign: 1, stage: "filter" }
orient2d(0, 0, 1, 1, 2, 2);                 // { sign: 0, stage: "exact" }
classifySegments(0, 0, 2, 0, 2, 0, 3, 3);   // { relation: "touch", collinear: false, stage: "filter" }
locateInRings([[[0, 0], [10, 0], [10, 10], [0, 10]]], 10, 5); // "boundary"
```

A float filter with a stated error bound answers first. An adaptive stage over float expansions answers most of the rest. The exact sign over dyadic numbers answers the last inputs.

The package has no runtime dependencies. The entry `@mark1russell7/predicates/corpus` is for the tests and the benches of this workspace. It is not in the npm package.

## The functions

| Function | Result | Error |
| --- | --- | --- |
| `orient2d(ax, ay, bx, by, cx, cy)` | The sign of the orientation of `a`, `b` and `c`, and the stage | Exact |
| `orient2dSign(...)` | The same sign without the stage, for a hot loop | Exact |
| `orient2dExact(...)` | The sign of the exact stage, with no filter | Exact |
| `incircle(ax, ay, bx, by, cx, cy, dx, dy)` | The sign of the in-circle test of `d`, and the stage | Exact |
| `incircleSign(...)`, `incircleExact(...)` | The same sign without the stage, and the exact stage alone | Exact |
| `classifySegments(ax, ay, bx, by, cx, cy, dx, dy)` | The relation of the closed segments `ab` and `cd`, the collinear flag and the stage | Exact |
| `orient2dShifted(ax, ay, bx, by, cx, cy, tx, ty)` | The sign of the orientation of `a`, `b` and the moved point `c + t`, and the stage | Exact |
| `orient2dShiftedSign(...)`, `orient2dShiftedExact(...)` | The same sign without the stage, and the exact stage alone | Exact |
| `classifySegmentsShifted(ax, ay, bx, by, cx, cy, dx, dy, tx, ty)` | The relation of the segment `ab` and the segment `cd` moved by `t` | Exact |
| `onSegmentShifted(ax, ay, bx, by, x, y, tx, ty)` | The value `true` when the point is on the closed segment `ab` moved by `t` | Exact |
| `compareShifted(x, t, y)` | The sign of `x + t - y` | Exact |
| `locateInRings(rings, x, y, tx?, ty?)` | The location of the point against the rings moved by `t`: `"inside"`, `"boundary"` or `"outside"` | Exact |
| `rayEdge(ax, ay, bx, by, x, y, tx?, ty?)` | The test of the edge `ab` moved by `t` and the ray from the point to the east: `"boundary"`, `"crosses"` or `"misses"` | Exact |
| `dyadic` | The dyadic numbers `m * 2^e` over `bigint`: `fromFloat`, `add`, `sub`, `mul`, `neg`, `sign`, `compare`, `compareBound` | Exact |

Five functions name the stage that decided the result: `orient2d`, `incircle`, `orient2dShifted`, `classifySegments` and `classifySegmentsShifted`. The value `stage` is `"filter"` or `"exact"`. The other functions give the answer alone.

The inputs must be finite. Each function refuses `NaN` and an infinite value with a `RangeError`, and the error names the input. The error of `dyadic.fromFloat` has the value only, and `dyadic.compareBound` accepts an infinite bound.

## The signs

- `orient2d` gives 1 when `a`, `b` and `c` turn counterclockwise in axes with `y` up. It gives -1 for a clockwise turn, and 0 when the points are on one line. This is the sign of Shewchuk.
- `incircle` gives 1 when `d` is inside the circle through `a`, `b` and `c`, and these points turn counterclockwise. A clockwise turn changes the sign. The value 0 tells that the four points are on one circle or one line.
- `robust-predicates` on npm gives the negative orientation sign, for axes with `y` down. Its in-circle sign is the same as the sign of this package.

## The relations of two segments

| Relation | Meaning |
| --- | --- |
| `disjoint` | The segments have no common point. |
| `cross` | The segments have one common point, inside each segment. |
| `touch` | The segments have exactly one common point, and it is an end. A shared end is a touch. |
| `overlap` | The segments are on one line, and their common part is longer than 0. |

The flag `collinear` is `true` when the four points are on one line. Then the order of the floats along the line gives the relation. A proper crossing, as `geom.segmentsCross` of highways, is the relation `cross`. A closed crossing is each relation except `disjoint`.

## The filters

| Predicate | The filter decides when | Bound |
| --- | --- | --- |
| `orient2d` | `abs(det) > ORIENT_BOUND * abs(left + right) + UNDERFLOW_TERM` | `ORIENT_BOUND = (3 + 32u) u` |
| `incircle` | `abs(det) > INCIRCLE_BOUND * permanent + INCIRCLE_UNDERFLOW_TERM * (alift + blift + clift + 1)` | `INCIRCLE_BOUND = (10 + 128u) u` |
| `orient2dShifted` | `abs(det) > ORIENT_SHIFTED_BOUND * (abs(left) + abs(right)) + 2k + 2 * UNDERFLOW_TERM` | `ORIENT_SHIFTED_BOUND = (4 + 64u) u` |

The value `u` is `2^-53`, `UNDERFLOW_TERM` is `2^-1069`, and `INCIRCLE_UNDERFLOW_TERM` is `2^-1022`. The in-circle filter multiplies its term at each call, and a product with a subnormal result is slow on some processors. So its factor is the smallest normal float. The bounds are the bounds of Shewchuk (1997) with a larger second term. The term for underflow is new: Shewchuk assumes that no operation underflows. The TSDoc of each bound has the proof sketch.

The filter of `orient2d` also decides an exact 0. When a factor of each product is a difference of two equal floats, the sign is 0. Two equal points `a` and `b` also give 0.

## The moved points

A test across the antimeridian moves a point or a polygon by 360 degrees. The float sum of a coordinate and 360 can round. Then a sign of the rounded point can be wrong, and the sign of each test changes with it.

The shifted forms take the point `c` and the translation `t` as different inputs, and give the sign of the exact moved point `c + t`:

- When the two sums have no rounding, the moved point is a float, and the stages of `orient2d` decide.
- Otherwise the shifted filter decides most inputs. The orientation is affine in `c`, so the tails of the sums add the term `k`.
- The exact sign over dyadic numbers decides the rest.

`classifySegmentsShifted` moves `a` and `b` by `-t` for the orientations about `cd`, because a translation does not change an orientation. On one line, `compareShifted` gives the order of a float and a moved float. The TSDoc of `ORIENT_SHIFTED_BOUND` has the proof.

## The adaptive stage

An input that the filter does not decide goes to the adaptive stage, from the method of Shewchuk (1997). Each step costs more than the last step. The stage has its own arithmetic in `src/expansion.ts`, and its answers are exact. A result of this stage has the stage `exact`.

| Predicate | Stage B | Stage C | Last stage |
| --- | --- | --- | --- |
| `orient2d` | The exact expansion of the float differences, with `ORIENT_STAGE_B = (2 + 64u) u` | The first-order terms of the tails, with `ORIENT_STAGE_C = 64u^2` and `RESULT_BOUND = 20u` | The full expansion, with no bound |
| `incircle` | The exact expansion of the float differences, with `INCIRCLE_STAGE_B = (4 + 128u) u` | The first-order terms of the tails, with `INCIRCLE_STAGE_C = 128u^2` and `RESULT_BOUND = 20u` | The exact sign over dyadic numbers |

When all tails are 0, the expansion of stage B is the exact value. These bounds are larger than the bounds of Shewchuk because their proof uses a simpler estimate. The TSDoc of each bound has the proof.

The stage accepts only inputs that are 0 or that have a magnitude from `2^-150` to `2^150`. So no operation underflows with an error or overflows. Other inputs get the exact sign over dyadic numbers.

The file `src/adaptive.test.ts` compares the stage with the exact stage on near-degenerate inputs and on ties. It also compares each measured error with its bound.

## The location of a point in rings

`locateInRings` uses the even-odd rule over all rings. A point on an edge or a vertex is on the boundary. For a polygon with holes in its exterior ring, a point in a hole is outside.

- Each position has `x` at index 0 and `y` at index 1. The next values are free, so a GeoJSON position fits.
- The ring closes from its last position to its first. An open ring and the same ring closed give the same location.
- Each position must be finite, also after an edge that has the point. The error names the position, for example `rings[0][3][0]`.
- The optional move `t = (tx, ty)` moves the rings with no rounding. The test moves the point by `-t` with the shifted forms.

```ts
import { locateInRings } from "@mark1russell7/predicates";

const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
locateInRings([square], 5, 5);              // "inside"
locateInRings([square], 10, 5);             // "boundary"
locateInRings([square], 5 + 360, 5, 360);   // "inside": the square moves by 360
```

### The test of one edge

An index of the edges examines only some edges of a ring. `rayEdge` gives the test of one edge, with the rule of `locateInRings`.

- The result is `"boundary"` when the point is on the edge.
- The result is `"crosses"` when the edge crosses the ray from the point to the east. One end is at or below `y`, and the other end is above `y`.
- Each other edge gives `"misses"`. The order of the ends does not change the result.
- An edge with `y` out of its range of y always misses. Thus an index can skip it.

A point that is not on the boundary is in the rings when an odd count of their edges crosses the ray.

```ts
import { rayEdge } from "@mark1russell7/predicates";

rayEdge(10, 0, 10, 10, 5, 5);   // "crosses": the edge is east of the point
rayEdge(0, 0, 0, 10, 5, 5);     // "misses": the edge is west of the point
rayEdge(10, 0, 10, 10, 10, 5);  // "boundary"
```

## The tests

The property tests compare each predicate with the exact rationals of `@mark1russell7/rational` on a seeded corpus:

- random points at the scales 1, `2^10` and `2^20`,
- whole numbers on a small grid, with many ties,
- near-degenerate points: ulp steps around a line or a circle,
- exact ties: repeated points, axis lines, corners of a box,
- tiny and huge scales, down to the subnormal floats and up to the overflow of a product,
- real inputs of layout engines for which the float sign is wrong.

On the same corpus without the tiny and huge scales, the signs agree with `robust-predicates`. On the tiny and huge scales, `robust-predicates` gives wrong signs, because its float stage underflows or overflows.

The file `src/stages.test.ts` counts the dyadic numbers, so an adaptive stage that is off fails. The file `src/size.test.ts` holds the bytecode of each hot function below the limit of the engine for an inlined function.
