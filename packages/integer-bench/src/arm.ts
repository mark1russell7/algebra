/**
 * One child of the bench: `node src/arm.ts <schoolbook | kronecker> --case <id>`. It makes the lists of the case, and
 * it examines that the two methods of `convolve` give the same list. Then it times `convolve` with its method by
 * `timeArm` of `@mark1russell7/rigor-bench`. It prints one JSON line for `freshRun`: the time of one call in
 * milliseconds, and the hash of the result.
 *
 * @packageDocumentation
 */
import { type ConvolveMethod, convolve } from "@mark1russell7/integer";
import { timeArm } from "@mark1russell7/rigor-bench";
import { canonicalHash } from "@mark1russell7/rigor-generators";
import { listsOf, parseCase } from "./cases.ts";
import { createPrinter } from "@mark1russell7/text/print";

/** The output of the command for a person: a result line to stdout, and a usage or failure line to stderr. */
const printer = createPrinter({ out: process.stdout, err: process.stderr });

/** The count of the counted samples of one child. */
const SAMPLES = 9;

const [method, flag, id] = process.argv.slice(2);
if ((method !== "schoolbook" && method !== "kronecker") || flag !== "--case" || id === undefined) {
  printer.error("Usage: node src/arm.ts <schoolbook | kronecker> --case <id>");
  process.exit(2);
}
const own: ConvolveMethod = method;
const [a, b] = listsOf(parseCase(id));
const result = convolve(a, b, { method: own }).map(String);
const other = convolve(a, b, { method: own === "schoolbook" ? "kronecker" : "schoolbook" }).map(String);
if (result.length !== other.length || result.some((value, i) => value !== other[i])) {
  printer.error(`The two methods of convolve give different lists for the case ${id}.`);
  process.exit(1);
}
const time = timeArm(() => convolve(a, b, { method: own }), { samples: SAMPLES, targetMs: 10, warmMs: 100 });
printer.line(JSON.stringify({ ms: time.ms, hash: canonicalHash(result).slice(0, 16), calls: time.calls }));
