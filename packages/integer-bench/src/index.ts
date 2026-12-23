/**
 * The bench of the limit of `convolve` of `@mark1russell7/integer` (roadmap item A34). It times the method `kronecker`
 * against the method `schoolbook` in fresh processes, with the runner and the verdicts of `@mark1russell7/rigor-bench`.
 * The report gives the least length from which `kronecker` is faster, and examines the value of `CONVOLVE_LIMIT`.
 *
 * @packageDocumentation
 */
export { allCases, BITS, type CaseSpec, caseId, LENGTHS, LONG_FACTOR, LONG_LENGTHS, listsOf, parseCase, type Shape } from "./cases.ts";
export { type JobFile, type JobLength, leastLength, markdown, type Report, type ReportOptions, report } from "./report.ts";
