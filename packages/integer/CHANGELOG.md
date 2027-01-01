# @mark1russell7/integer

## 0.1.5

### Patch Changes

- 52ef116: The type `Decoded` has one declaration, in `@mark1russell7/integer/structure`. The entry `/catalog` of `@mark1russell7/structures` exports it from there, and its copy goes. The form of the type does not change, so no caller changes its code. The version of `@mark1russell7/structures` is MINOR, because the API check cannot compare a type of another package. By the version rule, this MINOR has breaking changes, but no known caller breaks.

## 0.1.4

### Patch Changes

- ae38d05: The new entry `/structure` gives the type of the package as data: the domain, the way to JSON and back, and the structures with their laws. Integer has a ring and a lattice, rational has a field, a lattice and the maps from the integers, and linear has the vectors with the map of a matrix. The document `docs/TYPE-LIBRARIES.md` of the repository has the form.

## 0.1.3

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.1.2

### Patch Changes

- c431581: `convolve` has the option `method`: `schoolbook`, `kronecker` or `auto`, the default. The method `kronecker` packs each list into one bigint and multiplies the two bigints. The method `auto` selects `kronecker` when the shorter list has `CONVOLVE_LIMIT` items or more. The new exports are `CONVOLVE_LIMIT`, `ConvolveMethod` and `ConvolveOptions`. The results do not change.

## 0.1.1

### Patch Changes

- 33377aa: The new `ledgerCheck(scope)` of the entry `/unit-fractions` examines the text of a ledger part by part, with `write(part)` and `end()`. It holds only one line, so a ledger has no size limit. `checkLedger(scope, text)` uses it, with the same results. The command `check-ledger` of the script reads the standard input part by part.
