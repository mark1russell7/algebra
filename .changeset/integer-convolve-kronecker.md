---
"@mark1russell7/integer": patch
---

`convolve` has the option `method`: `schoolbook`, `kronecker` or `auto`, the default. The method `kronecker` packs each list into one bigint and multiplies the two bigints. The method `auto` selects `kronecker` when the shorter list has `CONVOLVE_LIMIT` items or more. The new exports are `CONVOLVE_LIMIT`, `ConvolveMethod` and `ConvolveOptions`. The results do not change.
