// The ledger: an explicit triple for each n up to a last value, in the open classes of a cover. Its text has one
// header line of JSON and one line "n x y z" for each n. `checkLedger` examines each line again, with no search.
import { mod } from "../modular.ts";
import { checkTriple, findTriple, type Triple, type UnitFractionProblem } from "./triple.ts";
import type { CheckResult } from "./check.ts";

/** The scope of a ledger: each n from the least n of the problem to `last`, with `n mod M` in the open classes. */
export interface LedgerScope {
  readonly problem: UnitFractionProblem;
  /** This value is the modulus M. */
  readonly modulus: bigint;
  /** These values are the residues of the open classes. */
  readonly open: readonly bigint[];
  /** This value is the last n of the ledger. */
  readonly last: bigint;
}

/** One line of a ledger: n and its triple, or no triple when the search finds none. */
export interface LedgerEntry {
  readonly n: bigint;
  readonly triple: Triple | undefined;
}

/** The name of the text format of a ledger. */
export const LEDGER_FORMAT = "unit-fractions-ledger/1";

/** This function gives the least residue of each open class of the scope once, the least first. */
export function openResidues(scope: LedgerScope): bigint[] {
  return [...new Set(scope.open.map((r) => mod(r, scope.modulus)))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** This function gives each n of the scope, the least first. */
export function* ledgerValues(scope: LedgerScope): Generator<bigint> {
  const residues = openResidues(scope);
  const least = scope.problem.least < 1n ? 1n : scope.problem.least;
  for (let base = least - mod(least, scope.modulus); base <= scope.last; base += scope.modulus) {
    for (const r of residues) {
      const n = base + r;
      if (n >= least && n <= scope.last) yield n;
    }
  }
}

/** This function gives the entry of each n of the scope, with the triple of `findTriple`. */
export function* ledger(scope: LedgerScope): Generator<LedgerEntry> {
  for (const n of ledgerValues(scope)) yield { n, triple: findTriple(scope.problem, n) };
}

/** This function gives the header line of the text of a ledger: JSON with a fixed order of keys. */
export function ledgerHeader(scope: LedgerScope): string {
  return JSON.stringify({
    format: LEDGER_FORMAT,
    numerator: String(scope.problem.numerator),
    least: String(scope.problem.least),
    distinct: scope.problem.distinct,
    modulus: String(scope.modulus),
    open: openResidues(scope).map(String),
    last: String(scope.last),
  });
}

/** This function gives the text line of an entry: "n x y z", or "n none" when the entry has no triple. */
export function ledgerLine(entry: LedgerEntry): string {
  return entry.triple === undefined ? `${String(entry.n)} none` : [entry.n, ...entry.triple].map(String).join(" ");
}

const INTEGER = /^(0|[1-9][0-9]*)$/;

/**
 * This function examines the text of a ledger against its scope. It does not trust the header or the search. It
 * passes when three conditions are true. The header is the header of the scope. The lines give each n of the scope
 * once, in order. `checkTriple` accepts the triple of each line.
 */
export function checkLedger(scope: LedgerScope, text: string): CheckResult {
  const failures: string[] = [];
  const lines = text.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  if (lines[0] !== ledgerHeader(scope)) failures.push("The header line is not the header of the scope.");
  const values = ledgerValues(scope);
  for (const [i, line] of lines.slice(1).entries()) {
    const expected = values.next();
    const parts = line.split(" ");
    if (parts.length === 2 && parts[1] === "none") {
      failures.push(`The line ${String(i + 2)} has no triple for n = ${String(parts[0])}.`);
      if (expected.done === true || String(expected.value) !== parts[0]) break;
      continue;
    }
    if (parts.length !== 4 || !parts.every((part) => INTEGER.test(part))) {
      failures.push(`The line ${String(i + 2)} is not four integers: ${line.slice(0, 80)}`);
      continue;
    }
    const [n, x, y, z] = parts.map(BigInt) as [bigint, bigint, bigint, bigint];
    if (expected.done === true || expected.value !== n) {
      failures.push(`The line ${String(i + 2)} has n = ${String(n)}, not ${expected.done === true ? "the end" : String(expected.value)}.`);
      break;
    }
    if (!checkTriple(scope.problem, n, [x, y, z])) failures.push(`The triple of n = ${String(n)} is not a solution.`);
  }
  const rest = values.next();
  if (rest.done !== true && failures.length === 0) failures.push(`The ledger stops before n = ${String(rest.value)}.`);
  return { ok: failures.length === 0, failures };
}
