# @mark1russell7/rational

This package does exact arithmetic with fractions in JavaScript. A rational is a record `{ n, d }` over `bigint`, always in lowest terms. Only `toNumber` rounds, and it gives the nearest double.

```sh
npm install @mark1russell7/rational
```

```ts
import { add, fromDecimal, fromNumber, fromText, toNumber } from "@mark1russell7/rational";

const sum = add(fromNumber(0.1), fromNumber(0.2));
toNumber(sum); // 0.3, because 1/10 + 2/10 is exactly 3/10
fromDecimal("0.0254"); // { n: 127n, d: 5000n }
fromText("3/4"); // { n: 3n, d: 4n }
```

## The value

- The denominator `d` is more than 0, and `gcd(n, d)` is 1. Zero is `0 / 1`.
- Two equal rationals have equal fields, so `equals` compares the fields.
- The functions make only values of this form. Do not make a `Rational` from a literal.
- A record from JSON, a store or other code can have another form. Read it with `normalize` before a calculation.
- Each operation refuses a denominator of 0 or less with a `RangeError`. It does not look for a common factor, because that test costs a gcd. `isRational` does this test.

## The functions

| Function | Result | Error |
| --- | --- | --- |
| `rational(n, d = 1n)` | The value `n / d` in lowest terms | Exact |
| `normalize(value)` | The rational of a record `{ n, d }` from other code, in lowest terms | Exact |
| `isRational(value)` | `true` for a record of two `bigint` fields in lowest terms with `d` above 0 | Exact |
| `ZERO`, `ONE` | The constants 0 and 1. The records are frozen | Exact |
| `fromText(text, { maxDigits }?)` | The value of a decimal text, or of a quotient of two decimals, for example `"3/4"`. It reads the text of `toString` | Exact |
| `fromDecimal(text, { maxDigits }?)` | The value of a decimal text, for example `"0.0254"` or `"1e-9"` | Exact |
| `fromNumber(x)` | The value of the shortest decimal that JavaScript prints for `x` | Exact for that decimal |
| `fromFloat(x)` | The exact binary value of the double `x`. The value `-0` gives 0 | Exact |
| `add`, `sub`, `mul`, `div`, `neg`, `abs`, `inverse` | The field operations | Exact |
| `pow(a, e)` | The power of `a` to an integer `e` | Exact |
| `root(a, k)` | The `k`-th root of `a` when it is a rational, and `null` when it is not | Exact |
| `integerRoot(n, k)` | The floor of the `k`-th root of an integer. It is the function of `@mark1russell7/integer` | Exact |
| `compare`, `equals`, `sign`, `isInteger` | The order and the tests | Exact |
| `min`, `max` | The smaller and the larger of two values | Exact |
| `RATIONAL_RING` | The record `{ zero, one, add, sub, mul, compare }` for a generic calculation over a ring | Exact |
| `floor`, `ceil` | The nearest integer below or above | Exact |
| `round(a)` | The nearest integer. The middle of two integers gives the even one: 1/2 gives 0, and 3/2 gives 2 | Exact |
| `gcd(a, b)` | The greatest common divisor of two integers. It is not negative. It is the `gcd` of `@mark1russell7/integer` | Exact |
| `toString(a)` | The text `"n/d"`, or `"n"` for an integer | Exact |
| `toNumber(a)` | The nearest double, with ties to even | Half a unit in the last place |

The name `cmp` is an old name of `compare`. It is deprecated, and version 0.3.0 removes it.

## The costs

- The fields grow with the calculation, so a long chain of steps has large integers. A sum takes the gcd of the two denominators first, so the numbers stay small where they can.
- The text `"1e999999999"` is short, but its value has a billion digits. So `fromDecimal` and `fromText` refuse a decimal of more than `MAX_DIGITS` digits (10,000) with a `RangeError`, before they calculate the value. The option `maxDigits` changes this limit.
- `pow` has no limit: `pow(a, e)` has approximately `|e|` times the digits of `a`. Examine an exponent from outside first.
- `root` and `integerRoot` need only a few steps for each index. An index of the count of bits or more gives its answer at once.

## The errors

The functions `div` and `inverse` refuse a zero divisor with a `RangeError`. The function `pow` refuses 0 to a negative power.

## The two readers of a number

- `fromNumber(0.1)` gives 1/10. It reads the decimal that JavaScript prints, so a decimal input of a person stays exact.
- `fromFloat(0.1)` gives 3602879701896397/2^55. It reads the bits of the double. Use it to examine the result of a float calculation.

## The entry `/structure`

This entry gives the rationals as data, in [the form of a type library](https://github.com/mark1russell7/algebra/blob/main/docs/TYPE-LIBRARIES.md). The types and the law checks are in `@mark1russell7/structures/catalog`.

| Export | Contents |
| --- | --- |
| `RATIONALS`, `NONZERO_RATIONALS` | The domains: the equality, the text and a sampler with a seed |
| `RATIONAL_TEXT` | The text of `toString`. The decoder refuses each other text, for example `"2/4"` and `"0.5"`. It also refuses a part of more than `MAX_DIGITS` digits |
| `RATIONAL_ADD`, `RATIONAL_MUL`, `RATIONAL_UNITS`, `RATIONAL_FIELD` | The two groups, the product monoid and the field |
| `RATIONAL_MIN`, `RATIONAL_MAX`, `RATIONAL_ORDER`, `RATIONAL_LATTICE` | The two semilattices, the total order and the lattice |
| `INTEGER_TO_RATIONAL`, `INTEGER_TO_RATIONAL_ORDER` | The map from the integers. It keeps the add, the product and the order, and it has no loss |
| `TYPES` | The list for the check of the library |

## The tests

The property tests use `fast-check` with a fixed seed. They examine the field laws on random rationals. The variable `PROPERTY_RUNS` sets the count of cases, and the default is 1000.
