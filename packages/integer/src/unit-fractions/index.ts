// The add-on /unit-fractions: the equation K/n = 1/x + 1/y + 1/z, with families of solutions for each class of n
// modulo M, an independent check of the families, and a ledger of explicit triples for the open classes.
export { checkCover, type CheckResult } from "./check.ts";
export { type ClassCover, type ClassFamily, classCover, type CoverOptions, DEFAULT_LIMIT, leastK } from "./cover.ts";
export { COVER_FORMAT, coverFromJson, coverToJson, readInteger, readModulus, readProblem, readScope } from "./json.ts";
export {
  checkLedger,
  LEDGER_FAILURE_LIMIT,
  LEDGER_FORMAT,
  LEDGER_LINE_LIMIT,
  type LedgerCheck,
  ledgerCheck,
  type LedgerCheckOptions,
  type LedgerEntry,
  ledger,
  ledgerHeader,
  ledgerLine,
  type LedgerScope,
  ledgerValues,
  openResidues,
} from "./ledger.ts";
export { compareEventually, evaluate, type IntegerPolynomial, positiveFromZero, shift } from "./polynomial.ts";
export { checkTriple, ERDOS_STRAUS, findTriple, SIERPINSKI, type Triple, type UnitFractionProblem } from "./triple.ts";
