# @procedures/structures

This package gives the check of a type library as a procedure. A type library gives its type as data, in [the form of a type library](https://github.com/mark1russell7/algebra/blob/main/docs/TYPE-LIBRARIES.md). The package is private, and it is not on npm.

## The procedure

`structures.checkPackage` calls `checkPackage` of `@mark1russell7/structures/catalog` and gives its report.

| Input | Contents |
| --- | --- |
| `library` | The npm name of a library of the host |
| `seed` | The seed of the law tests. The default is 1 |
| `samples` | The count of samples of each law, from 1 to 10,000. The default is 500 |

The report has the fields `name`, `problems` and `reports`. The library passes when the list `problems` is empty. A library with problems is a result of the call, not an error.

The check holds the thread of the host. A call with 10,000 samples can hold it for some seconds.

## The libraries of a host

A type library has functions, and JSON has no functions. So the host gives the libraries, and a call names one of them. The default list has integer, rational, interval and linear. A host can give its own list:

```ts
import { createRegistry } from "@procedures/client";
import { createStructuresModule, TYPE_LIBRARIES } from "@procedures/structures";
import manifest from "./package.json" with { type: "json" };
import * as entry from "./src/structure.ts";

const registry = createRegistry(createStructuresModule([...TYPE_LIBRARIES, { manifest, entry }]));
```

The import of `@procedures/structures/register` puts the procedure with the default list into the global registry.

## The command line and MCP

Start these commands in the folder of the package:

```sh
pnpm cli structures checkPackage --library @@mark1russell7/integer --json
pnpm mcp
```

On the command line, a value that starts with one `@` names a file. The text `@@` gives one `@`.

## The telemetry

The host registers the providers of OpenTelemetry. With no provider, each signal is a no-op.

| Signal | Name | Contents |
| --- | --- | --- |
| Span | `structures.checkPackage` | The library, the result, and the counts of the laws, the cases and the problems |
| Histogram | `structures.call.duration` | The seconds of each call. A failed call has `error.type` |
| Log record | | `INFO` for a library that passes, `WARN` for a library with problems, `ERROR` for a failed call |

No signal has the text of a problem or of an error. The report has the problems.
