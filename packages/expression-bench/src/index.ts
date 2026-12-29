/**
 * The bench of the time claim of A3 on the corpus of A12. It times `compileFloat` of `@mark1russell7/expression`
 * against a written JavaScript function of each document. The records and the verdicts come from
 * `@mark1russell7/rigor-bench`.
 *
 * @packageDocumentation
 */
export { type ArmKind, BENCH_FAMILIES, benchCaseOf, type BenchFamily, type Case, caseOf, closed, COMPILE_ROUNDS, compiled, compileTimes, type CompileTimes, type Evaluate, familyOf, type PairName, PAIRS, taped } from "./cases.ts";
export { BOUND_LIMIT, type CompileFacts, compileMarkdown, compileRatio, LIMIT, limitReads, markdown, type Report, report, SIZE_GROUPS, sizeMarkdown, type SizeRow, type Speed, speed, speedBySize, speedMarkdown, speedReads, type Verdict, VEX_LIMIT } from "./report.ts";
export { boundBody, moduleFile, type Read, recordModule, type Written, writtenBody, writtenModule } from "./source.ts";
export { type WorkCounts, workOf } from "./counts.ts";
export { documentOf, type Formula, FORMULAS, type NumberRecord, type OverRecords, PLAIN_PAIRS, type RecordResult, recordsOf, VEX_PAIRS, type VexArm, type VexCase, vexCase, vexModule, type VexPair } from "./vex.ts";
export { armOver, type CaseFile, type CaseHashes, casesFile, type HashedChild, type Library, type RecordModule, sameHashes, sumOf, valuesHash } from "./vex-arms.ts";
export { countsMarkdown, keepRun, type RunParts, vexBench, type VexBenchOptions, type VexReport, writeCases } from "./vex-bench.ts";
