# @mark1russell7/expression

## 0.1.0

### Minor Changes

- The first version for npm.
  - An expression is a document of `@mark1russell7/coeval`, with a zod schema, a summary of each node and a seeded generator.
  - The evaluators `compileFloat`, `compileInterval`, `compileBall`, `compileExact`, `compileBigfloat` and `compileStatic` read the same document. Each result states its error.
  - The option `bounds: false` of `compileFloat` and `compileTape` gives a value with no bound, and that result has a type of its own.
  - The function `emitTape` prints a document as JavaScript statements, for a compiler that prints modules. The entry `/bounds` has the rules that the statements call with the bound on.
