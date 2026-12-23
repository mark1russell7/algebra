# @mark1russell7/integer

## 0.1.3

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.1.2

### Patch Changes

- c431581: `convolve` has the option `method`: `schoolbook`, `kronecker` or `auto`, the default. The method `kronecker` packs each list into one bigint and multiplies the two bigints. The method `auto` selects `kronecker` when the shorter list has `CONVOLVE_LIMIT` items or more. The new exports are `CONVOLVE_LIMIT`, `ConvolveMethod` and `ConvolveOptions`. The results do not change.

## 0.1.1

### Patch Changes

- 33377aa: The new `ledgerCheck(scope)` of the entry `/unit-fractions` examines the text of a ledger part by part, with `write(part)` and `end()`. It holds only one line, so a ledger has no size limit. `checkLedger(scope, text)` uses it, with the same results. The command `check-ledger` of the script reads the standard input part by part.
