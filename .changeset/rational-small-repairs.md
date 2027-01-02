---
"@mark1russell7/integer": patch
"@mark1russell7/rational": minor
"@mark1russell7/linear": patch
---

Rationals have `fromText`, `min`, `max` and `round`, and the integer root is now a function of integer. PATCH for integer and linear: before 1.0.0, a feature or a fix raises PATCH. MINOR for rational: the text decoder of `/structure` refuses long texts that it accepted before.

- integer: the new functions `bitLength` and `integerRoot`. `gcd`, `lcm` and `extendedGcd` refuse a value that is not a `bigint` with a `TypeError`. Before this change a call with plain numbers had no end.
- integer: the entry `/structure` exports `SAMPLE_BOUNDS`, the bounds of the draws of its sampler.
- rational: `fromText` reads a decimal or a quotient of two decimals, so it reads each text of `toString`. `round` gives the even integer for a half.
- rational: `root` and `integerRoot` give an answer for each large index. Before this change a large index gave an error of the engine.
- rational: `fromDecimal` reads a long decimal without a gcd, accepts a zero with each exponent, and writes only the start of a bad text in its error.
- rational: `RATIONAL_TEXT` refuses a numerator or a denominator of more than 10,000 digits.
- rational: `ZERO` and `ONE` are frozen. `cmp` is deprecated, and version 0.3.0 removes it. Use `compare`.
- linear: `toRational` reads its texts with `fromText`.
