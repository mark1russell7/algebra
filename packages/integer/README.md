# @mark1russell7/integer

This package holds the exact integer arithmetic of algebra (roadmap item A33). Each function works on `bigint`. The core entry imports no package. The entries `/unit-fractions` and `/structure` are add-ons.

## The core

| Function | Result |
| --- | --- |
| `gcd(a, b)`, `lcm(a, b)` | The greatest common divisor and the least common multiple. They are not negative |
| `extendedGcd(a, b)` | The divisor `gcd` and two coefficients `x` and `y` with `a·x + b·y = gcd` |
| `bitLength(n)` | The count of bits of a value of 0 or more. The count for 0 is 0 |
| `integerRoot(n, k)` | The floor of the `k`-th root of a value of 0 or more. The time does not grow with a large index `k` |
| `mod(a, m)` | The least residue of `a` modulo `m`, from 0 to `m − 1` |
| `modPow(base, exponent, m)` | The power modulo `m`, by squares. A negative exponent uses the inverse |
| `modInverse(a, m)` | The inverse of `a` modulo `m`, or `undefined` when `a` and `m` have a common divisor |
| `crt(congruences)` | One congruence that is the solution of the list, or `undefined` when two congruences do not agree |
| `convolve(a, b, options)` | The convolution of two lists: the coefficients of the product of two polynomials. The option `method` is `schoolbook`, `kronecker` or `auto` |
| `CONVOLVE_LIMIT` | The shortest length of the shorter list for which the method `auto` selects `kronecker`: 64. A bench in CI sets it |

A modulus less than 1 gives a `RangeError`. `gcd`, `lcm` and `extendedGcd` refuse a value that is not a `bigint` with a `TypeError`. The moduli of `crt` can have common divisors.

```ts
import { crt, modInverse, modPow } from "@mark1russell7/integer";

modPow(3n, 200n, 1000n); // 1n
modInverse(4n, 6n); // undefined, because gcd(4, 6) is 2
crt([{ residue: 2n, modulus: 3n }, { residue: 3n, modulus: 5n }]); // { residue: 8n, modulus: 15n }
```

## The add-on `/unit-fractions`

The add-on examines the equation K/n = 1/x + 1/y + 1/z in positive integers. A problem is `{ numerator, least, distinct }`. `ERDOS_STRAUS` is 4/n with `x < y < z` for each `n ≥ 3`. `SIERPINSKI` is 5/n with positive integers for each `n ≥ 2`.

- `checkTriple(problem, n, triple)` examines one solution exactly.
- `findTriple(problem, n)` finds the solution with the least `x` by an exhaustive search, or gives `undefined`.
- `classCover(problem, M)` finds a family for each class of n modulo M that it covers. A family is three polynomials in k with integer coefficients, for `n = M·k + r`. The classes with no family stay open.
- `checkCover(cover)` does not trust the search. It examines the identity `K·x·y·z = n·(x·y + y·z + z·x)` in Z[k] exactly. Each polynomial p of the family must also have each coefficient of `p(k + k0)` 0 or more, and a positive constant term. Each k below the shift k0 has a small triple.
- `ledger(scope)` gives a triple for each n up to a last value in the open classes. `checkLedger(scope, text)` examines each line again.
- `ledgerCheck(scope)` examines the text of a ledger part by part, with `write(part)` and `end()`. A part can stop inside a line. The check holds only one line, so a ledger has no size limit.
- A line longer than `LEDGER_LINE_LIMIT` (65,536 characters) stops the check. The result keeps the first `LEDGER_FAILURE_LIMIT` (100) failures and counts the others. The options `lineLimit` and `failureLimit` change the two limits.

These are known results, checked again by machine. They are not new mathematics. Mordell found the families of the types I and II of 4/n. For M = 840, the open classes of 4/n are 1, 121, 169, 289, 361 and 529, the classes of Mordell. For 5/n, these families leave 9 open classes modulo 840. This is a computed fact of the families, not a known bound.

## The entry `/structure`

This entry gives the integers as data, in [the form of a type library](https://github.com/mark1russell7/algebra/blob/main/docs/TYPE-LIBRARIES.md). It imports no package. The types and the law checks are in `@mark1russell7/structures/catalog`.

| Export | Contents |
| --- | --- |
| `INTEGERS` | The domain: the equality, the text and a sampler with a seed |
| `INTEGER_TEXT` | The canonical decimal text. The decoder refuses each other text, for example `"01"` and `"-0"` |
| `INTEGER_ADD`, `INTEGER_MUL`, `INTEGER_RING` | The add group, the product monoid and the ring |
| `INTEGER_MIN`, `INTEGER_MAX`, `INTEGER_LATTICE` | The two semilattices, and the lattice with the total order |
| `TYPES` | The list for the check of the library |

## The command line

You can start the script `scripts/unit-fractions.ts` with `node` and no install. It reads JSON on the standard input and writes the result on the standard output.

| Command | Input | Output |
| --- | --- | --- |
| `cover` | `{ numerator, least, distinct, modulus, limit }` | One line of JSON: the families and the open classes |
| `check-cover <expected>` | The output of `cover` | Exit code 0 when the check passes |
| `ledger` | `{ numerator, least, distinct, modulus, open, last }` | One header line of JSON, then one line `n x y z` for each n |
| `check-ledger <expected>` | The output of `ledger`, of any size | Exit code 0 when the check passes |

`check-ledger` reads the ledger part by part. So a ledger larger than the memory or the longest string of V8 (536,870,888 characters) passes the check. The argument `<expected>` is JSON. A check also compares the problem of the input with it. A failed check writes each failure on the standard error and gives the exit code 1. A bad input gives the exit code 2.

```sh
echo '{"numerator":4,"least":3,"distinct":true,"modulus":840,"limit":60}' \
  | node scripts/unit-fractions.ts cover \
  | node scripts/unit-fractions.ts check-cover '{"numerator":4,"least":3,"distinct":true,"modulus":840}'
```

## The tests

The tests draw their inputs from a seed with `@mark1russell7/rigor-generators`. A second check examines each identity of a cover with the polynomials of `@algebra/polynomial` over exact rationals. That check is a test of `@algebra/polynomial`. Changed families, triples and lines must fail the checks, so each check is not empty.
