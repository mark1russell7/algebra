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

/** The default line limit of `ledgerCheck`: the most characters of one line (64 Ki). A ledger line is much shorter. */
export const LEDGER_LINE_LIMIT = 65_536;

/** The default failure limit of `ledgerCheck`: the most failures that the result keeps. */
export const LEDGER_FAILURE_LIMIT = 100;

/** The options of `ledgerCheck`. */
export interface LedgerCheckOptions {
  /** This value is the most characters of one line. A longer line fails, and the check stops. */
  readonly lineLimit?: number | undefined;
  /** This value is the most failures that the result keeps. The result counts the other failures. */
  readonly failureLimit?: number | undefined;
}

/** A check of the text of a ledger, part by part. The parts can have any cut, also inside a line or a character. */
export interface LedgerCheck {
  /** This method examines the next part of the text. */
  write(part: string): void;
  /** This method ends the text and gives the result. */
  end(): CheckResult;
}

/**
 * This function gives a check of the text of a ledger against its scope, part by part. The check holds only one
 * line of the text. So the size of a ledger has no limit of memory or of the length of a string.
 *
 * The check does not trust the header or the search. It passes when three conditions are true. The header is the
 * header of the scope. The lines give each n of the scope once, in order. `checkTriple` accepts the triple of each line.
 */
export function ledgerCheck(scope: LedgerScope, options: LedgerCheckOptions = {}): LedgerCheck {
  const lineLimit = options.lineLimit ?? LEDGER_LINE_LIMIT;
  const failureLimit = options.failureLimit ?? LEDGER_FAILURE_LIMIT;
  const header = ledgerHeader(scope);
  const values = ledgerValues(scope);
  const failures: string[] = [];
  let count = 0;
  let lineNumber = 0;
  let stopped = false;
  let rest = "";
  const fail = (failure: string): void => {
    count += 1;
    if (failures.length < failureLimit) failures.push(failure);
  };
  const line = (text: string): void => {
    lineNumber += 1;
    if (lineNumber === 1) {
      if (text !== header) fail("The header line is not the header of the scope.");
      return;
    }
    const expected = values.next();
    const parts = text.split(" ");
    if (parts.length === 2 && parts[1] === "none") {
      fail(`The line ${String(lineNumber)} has no triple for n = ${String(parts[0])}.`);
      if (expected.done === true || String(expected.value) !== parts[0]) stopped = true;
      return;
    }
    if (parts.length !== 4 || !parts.every((part) => INTEGER.test(part))) {
      fail(`The line ${String(lineNumber)} is not four integers: ${text.slice(0, 80)}`);
      return;
    }
    const [n, x, y, z] = parts.map(BigInt) as [bigint, bigint, bigint, bigint];
    if (expected.done === true || expected.value !== n) {
      fail(`The line ${String(lineNumber)} has n = ${String(n)}, not ${expected.done === true ? "the end" : String(expected.value)}.`);
      stopped = true;
      return;
    }
    if (!checkTriple(scope.problem, n, [x, y, z])) fail(`The triple of n = ${String(n)} is not a solution.`);
  };
  return {
    write(part) {
      let start = 0;
      for (let at = part.indexOf("\n"); at !== -1 && !stopped; at = part.indexOf("\n", start)) {
        line(rest + part.slice(start, at));
        rest = "";
        start = at + 1;
      }
      if (stopped) return;
      rest += part.slice(start);
      if (rest.length > lineLimit) {
        fail(`The line ${String(lineNumber + 1)} has more than ${String(lineLimit)} characters.`);
        stopped = true;
        rest = "";
      }
    },
    end() {
      if (!stopped && rest !== "") line(rest);
      rest = "";
      if (lineNumber === 0) fail("The header line is not the header of the scope.");
      const next = values.next();
      if (next.done !== true && count === 0) fail(`The ledger stops before n = ${String(next.value)}.`);
      if (count > failures.length) failures.push(`The check found ${String(count - failures.length)} more failures.`);
      return { ok: count === 0, failures };
    },
  };
}

/**
 * This function examines the text of a ledger against its scope, with `ledgerCheck` and no limits. For a large ledger,
 * give the parts of its text to `ledgerCheck`.
 */
export function checkLedger(scope: LedgerScope, text: string): CheckResult {
  const check = ledgerCheck(scope, { lineLimit: Infinity, failureLimit: Infinity });
  check.write(text);
  return check.end();
}
