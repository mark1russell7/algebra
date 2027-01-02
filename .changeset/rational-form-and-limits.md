---
"@mark1russell7/rational": minor
"@mark1russell7/linear": minor
---

Rationals have a limit for decimal texts, a check of their form and a faster sum. MINOR: before 1.0.0, a breaking change raises MINOR, and calls that gave an answer before can now give an error.

- `fromDecimal` refuses a decimal of more than 10,000 digits with a `RangeError`, before it calculates the value. The new option `maxDigits` and the new constant `MAX_DIGITS` set the limit.
- Each operation refuses a denominator of 0 or less with a `RangeError`. Before this change the answer was wrong with no error.
- The new function `normalize` gives the rational of a record from other code. The new function `isRational` tells if a record is in lowest terms.
- `add` and `sub` take the gcd of the two denominators first, so a long sum uses smaller numbers.
- `toRational` and `vector` of linear read a record `{ n, d }` with `normalize`. Before this change a record that was not in lowest terms gave wrong answers.
