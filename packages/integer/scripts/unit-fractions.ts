/**
 * The command line of the entry /unit-fractions: `node scripts/unit-fractions.ts <command> [<expected>]`. It reads JSON
 * or a ledger on the standard input and writes the result on the standard output. It reads a ledger part by part, so a
 * ledger has no size limit. It imports only `node:` modules and the source of this package, so it runs with no install.
 *
 * - `cover`: the input `{ numerator, least, distinct, modulus, limit }` gives one line of JSON with the families.
 * - `check-cover <expected>`: the input is the output of `cover`. The argument has the fields of the problem, the
 *   modulus, and optionally `open`.
 * - `ledger`: the input `{ numerator, least, distinct, modulus, open, last }` gives the text of a ledger.
 * - `check-ledger <expected>`: the input is the text of a ledger. The argument is the scope of the ledger.
 *
 * The exit code is 0 for a result or a check that passes, 1 for a check that fails and 2 for a bad input.
 *
 * @packageDocumentation
 */
import { text } from "node:stream/consumers";
import {
  checkCover,
  classCover,
  coverFromJson,
  coverToJson,
  ledger,
  ledgerCheck,
  ledgerHeader,
  ledgerLine,
  readInteger,
  readModulus,
  readProblem,
  readScope,
} from "../src/unit-fractions/index.ts";

const USAGE = "Usage: node scripts/unit-fractions.ts cover | check-cover <expected> | ledger | check-ledger <expected>";

/** The count of ledger lines in one write to the standard output. */
const LINES_PER_WRITE = 4096;

function parseJson(text: string, what: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`The ${what} is not JSON.`);
  }
}

async function write(chunk: string): Promise<void> {
  if (!process.stdout.write(chunk)) await new Promise<void>((resolve) => process.stdout.once("drain", () => resolve()));
}

function fail(failures: readonly string[]): number {
  for (const failure of failures) process.stderr.write(`${failure}\n`);
  return 1;
}

function sameList(a: readonly bigint[], b: readonly bigint[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

async function main(args: readonly string[]): Promise<number> {
  const [command, expectedText, ...rest] = args;
  if (command === "cover" && expectedText === undefined) {
    const record = parseJson(await text(process.stdin), "input") as Record<string, unknown>;
    const limit = record["limit"] === undefined ? undefined : Number(readInteger(record["limit"], "limit"));
    await write(`${coverToJson(classCover(readProblem(record), readModulus(record["modulus"]), { limit }))}\n`);
    return 0;
  }
  if (command === "ledger" && expectedText === undefined) {
    const scope = readScope(parseJson(await text(process.stdin), "input"));
    let lines = [ledgerHeader(scope)];
    for (const entry of ledger(scope)) {
      lines.push(ledgerLine(entry));
      if (lines.length >= LINES_PER_WRITE) {
        await write(`${lines.join("\n")}\n`);
        lines = [];
      }
    }
    if (lines.length > 0) await write(`${lines.join("\n")}\n`);
    return 0;
  }
  if (expectedText === undefined || rest.length > 0) throw new Error(USAGE);
  const expected = parseJson(expectedText, "argument <expected>") as Record<string, unknown>;
  if (command === "check-cover") {
    let cover;
    try {
      cover = coverFromJson(await text(process.stdin));
    } catch (error) {
      return fail([`The input is not a cover: ${error instanceof Error ? error.message : String(error)}`]);
    }
    const problem = readProblem(expected);
    const failures: string[] = [];
    const { numerator, least, distinct } = cover.problem;
    if (numerator !== problem.numerator || least !== problem.least || distinct !== problem.distinct) failures.push("The problem of the cover is not the expected problem.");
    if (cover.modulus !== readModulus(expected["modulus"])) failures.push("The modulus of the cover is not the expected modulus.");
    if (expected["open"] !== undefined) {
      const open = (expected["open"] as unknown[]).map((r, i) => readInteger(r, `open[${String(i)}]`));
      if (!sameList(cover.open, open)) failures.push(`The open classes are ${cover.open.join(", ")}, not ${open.join(", ")}.`);
    }
    failures.push(...checkCover(cover).failures);
    return failures.length === 0 ? 0 : fail(failures);
  }
  if (command === "check-ledger") {
    // The check gets the ledger part by part, so a ledger larger than the longest string of V8 passes the check.
    const check = ledgerCheck(readScope(expected));
    process.stdin.setEncoding("utf8");
    for await (const part of process.stdin) check.write(part as string);
    const result = check.end();
    return result.ok ? 0 : fail(result.failures);
  }
  throw new Error(USAGE);
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 2;
}
