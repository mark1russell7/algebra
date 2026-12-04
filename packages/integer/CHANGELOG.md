# @mark1russell7/integer

## 0.1.1

### Patch Changes

- 33377aa: The new `ledgerCheck(scope)` of the entry `/unit-fractions` examines the text of a ledger part by part, with `write(part)` and `end()`. It holds only one line, so a ledger has no size limit. `checkLedger(scope, text)` uses it, with the same results. The command `check-ledger` of the script reads the standard input part by part.
