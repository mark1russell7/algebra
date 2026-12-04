/**
 * The report of the bench of `convolve`. The claim of each case is "the method `kronecker` takes at most the time of the
 * method `schoolbook`": the limit 1 of `pooledLimitVerdict` of `@mark1russell7/rigor-bench`. The A/A noise of each case
 * comes from its own A/A rounds, and the noise cap stops a pass on a noisy run.
 *
 * - The least length of a job is the least length from which each case of that length or longer is `within`.
 * - The slower length of a job is the largest length with a case `beyond`: there, `kronecker` takes more time.
 * - A job is `within` at or above its least length, and `beyond` at or below its slower length. Between them, a
 *   case cannot decide, and the job has no read. Thus a noisy case gives no read, not a block.
 * - The worst length is the largest least length of the jobs.
 * - `CONVOLVE_LIMIT` is at least the worst length. Thus the method `auto` selects `kronecker` only where each job finds it faster.
 * - `CONVOLVE_LIMIT` is at most the next length of the grid after the worst length. Thus `auto` keeps the gain of `kronecker`.
 * - Each case of the pool with a length of `CONVOLVE_LIMIT` or more is `within`.
 *
 * @packageDocumentation
 */
import {
  type CaseLimit,
  type CaseRead,
  isBlock,
  type JobRecords,
  type LimitOutcome,
  pooledLimitVerdict,
} from "@mark1russell7/rigor-bench";
import type { BenchEnv } from "@mark1russell7/rigor-bench/fresh";
import { parseCase } from "./cases.ts";

/** The file of one job: its records and the computer of the job. */
export interface JobFile extends JobRecords {
  readonly env: BenchEnv;
}

/** The options of a report. */
export interface ReportOptions {
  /** The value of `CONVOLVE_LIMIT` that the report examines. */
  readonly limit: number;
  /** The noise cap on the A/A spread of each case, on a log scale. The default is 0.1. */
  readonly noiseCap?: number;
  /** The level of the interval of each case. The default is 0.95. */
  readonly level?: number;
  /** The least count of jobs. The default is 5: the limit comes from the worst of 5 runs or more. */
  readonly jobs?: number;
}

/** The least length and the slower length of one job, and the read of the limit in that job. */
export interface JobLength {
  readonly job: string;
  /** The least length, or undefined when a case of the longest length is not `within`. */
  readonly least: number | undefined;
  /** The largest length with a case `beyond`, or undefined when no case is `beyond`. */
  readonly slower: number | undefined;
  /** The read of `CONVOLVE_LIMIT` in this job. */
  readonly outcome: LimitOutcome;
  readonly reason: string;
}

/** The report of a run of the bench. */
export interface Report {
  readonly limit: number;
  readonly noiseCap: number;
  readonly level: number;
  readonly jobs: readonly JobLength[];
  /** The largest least length of the jobs, or undefined when a job has no least length. */
  readonly worst: number | undefined;
  /** The largest limit that keeps the gain: the next length of the grid after the worst length. */
  readonly ceiling: number | undefined;
  /** The verdict of each case over the records of all jobs. */
  readonly cases: readonly CaseLimit[];
  /** The reads of the check line: a block decides before a no-read. */
  readonly reads: readonly CaseRead[];
  readonly outcome: LimitOutcome;
  readonly reason: string;
}

/** This function gives the length of the shorter list of a case. */
const lengthOf = (c: { readonly case: string }): number => parseCase(c.case).length;

/**
 * This function gives the least length and the slower length of a list of case verdicts, and the read of a limit.
 *
 * @param cases - The verdict of each case.
 * @param limit - The value of `CONVOLVE_LIMIT`.
 * @returns The least length, the slower length, the read of the limit and its reason.
 */
export function leastLength(cases: readonly CaseLimit[], limit: number): Omit<JobLength, "job"> {
  const lengths = [...new Set(cases.map(lengthOf))].sort((x, y) => y - x);
  let least: number | undefined;
  let stop: CaseLimit | undefined;
  for (const length of lengths) {
    stop = cases.find((c) => lengthOf(c) === length && c.outcome !== "within");
    if (stop !== undefined) break;
    least = length;
  }
  const slow = cases.filter((c) => c.outcome === "beyond").map(lengthOf);
  const slower = slow.length === 0 ? undefined : Math.max(...slow);
  const facts = { least, slower };
  if (lengths.length === 0) return { ...facts, outcome: "cannot decide", reason: "The job has no case." };
  if (least !== undefined && limit >= least) return { ...facts, outcome: "within", reason: `From the length ${least}, kronecker takes at most the time of schoolbook.` };
  if (slower !== undefined && limit <= slower) return { ...facts, outcome: "beyond", reason: `At the length ${slower}, kronecker takes more time. The limit is ${limit}.` };
  const first = stop === undefined ? "" : ` The first is ${JSON.stringify(stop.case)}.`;
  return { ...facts, outcome: "cannot decide", reason: `A case of a length of ${limit} or more cannot decide, and no case of these lengths is beyond.${first}` };
}

/**
 * This function gives the report of the records of the jobs.
 *
 * @param jobs - The records of each job: the pair (schoolbook, kronecker) and the A/A pair (schoolbook, schoolbook).
 * @param options - The value of `CONVOLVE_LIMIT`, the noise cap, the level and the least count of jobs.
 * @returns The least length of each job, the worst length, the verdict of each case and the reads of the check line.
 */
export function report(jobs: readonly JobRecords[], options: ReportOptions): Report {
  const noiseCap = options.noiseCap ?? 0.1;
  const level = options.level ?? 0.95;
  const verdict = pooledLimitVerdict(jobs, { limit: 1, caseLevel: level, aaFrom: "rounds", noiseCap });
  const lengths = verdict.jobs.map((j): JobLength => ({ job: j.job, ...leastLength(j.verdict.cases, options.limit) }));
  const known = lengths.map((j) => j.least);
  const worst = known.length > 0 && known.every((l) => l !== undefined) ? Math.max(...(known as number[])) : undefined;
  const grid = [...new Set(verdict.pooled.cases.map(lengthOf))].sort((x, y) => x - y);
  const ceiling = worst === undefined ? undefined : (grid.find((l) => l > worst) ?? worst);
  const enough = options.jobs ?? 5;
  const reads: CaseRead[] = [
    { case: `at least ${enough} jobs`, outcome: jobs.length >= enough ? "within" : "cannot decide" },
    ...lengths.map((j) => ({ case: `least length of job ${j.job}`, outcome: j.outcome })),
    { case: "CONVOLVE_LIMIT at least the worst length", outcome: worstRead(lengths) },
    { case: "CONVOLVE_LIMIT keeps the gain", outcome: ceiling === undefined ? "cannot decide" : options.limit <= ceiling ? "within" : "beyond" },
    ...verdict.pooled.cases.filter((c) => lengthOf(c) >= options.limit).map((c) => ({ case: c.case, outcome: c.outcome })),
  ];
  const outcome: LimitOutcome = reads.some((r) => isBlock(r.outcome)) ? "beyond" : reads.some((r) => r.outcome !== "within") ? "cannot decide" : "within";
  const value = worst === undefined ? "no worst length" : `the worst length ${worst} and the ceiling ${ceiling}`;
  const reason = `CONVOLVE_LIMIT is ${options.limit}, with ${value} over ${jobs.length} jobs. ${verdict.reason}`;
  return { limit: options.limit, noiseCap, level, jobs: lengths, worst, ceiling, cases: verdict.pooled.cases, reads, outcome, reason };
}

/** This function gives the read of the worst length: `beyond` when a job is `beyond`, and `within` when each job is `within`. */
function worstRead(jobs: readonly JobLength[]): LimitOutcome {
  if (jobs.some((j) => j.outcome === "beyond")) return "beyond";
  return jobs.length > 0 && jobs.every((j) => j.outcome === "within") ? "within" : "cannot decide";
}

/** This function gives the report as Markdown, for the summary of a run. */
export function markdown(r: Report): string {
  const f = (x: number): string => x.toFixed(3);
  const word = r.outcome === "within" ? "holds" : r.outcome === "beyond" ? "does not hold" : "has no read";
  const lines = [
    `The limit of convolve (A34) **${word}** (${r.outcome}). ${r.reason}`,
    "",
    `The claim of each case is "kronecker / schoolbook is at most 1", at the level ${r.level} with the noise cap ${r.noiseCap}.`,
    "",
    "| Job | Least length | Slower length | Outcome | Reason |",
    "| --- | --- | --- | --- | --- |",
    ...r.jobs.map((j) => `| ${j.job} | ${j.least ?? "none"} | ${j.slower ?? "none"} | ${j.outcome} | ${j.reason} |`),
    "",
    "| Case | kronecker / schoolbook | Interval | Bound | Outcome |",
    "| --- | --- | --- | --- | --- |",
    ...[...r.cases]
      .sort((x, y) => lengthOf(x) - lengthOf(y) || x.case.localeCompare(y.case))
      .map((c) => `| ${c.case} | ${f(c.ratio)} | [${f(c.low)}, ${f(c.high)}] | ${f(c.bound)} | ${c.outcome} |`),
  ];
  return lines.join("\n") + "\n";
}
