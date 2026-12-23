/**
 * The report of the bench of `convolve`. The claim of each case is "the method `kronecker` takes at most the time of the
 * method `schoolbook`": the limit 1 of `pooledLimitVerdict` of `@mark1russell7/rigor-bench`. The A/A noise of each case
 * comes from its own A/A rounds, and the noise cap stops a pass on a noisy run.
 *
 * - The noise cap comes from the file `aa-limits.json`: `aaLimits` of `@mark1russell7/rigor-bench` over the A/A
 *   rounds of 5 quiet jobs or more of earlier runs. With no file, or with other rounds than the file, the run has no read.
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
  type AaLimits,
  aaLimitOf,
  aaLimits,
  aaStats,
  type CaseLimit,
  type GateRecordCase,
  isBlock,
  type JobAaStats,
  type JobRecords,
  type LimitOutcome,
  limitRecordCases,
  pooledLimitVerdict,
} from "@mark1russell7/rigor-bench";
import type { BenchEnv } from "@mark1russell7/rigor-bench/fresh";
import { parseCase } from "./cases.ts";

/** The file of one job: its records and the computer of the job. */
export interface JobFile extends JobRecords {
  readonly env: BenchEnv;
}

/** The A/A limits of earlier runs: the file `aa-limits.json`. */
export interface AaLimitsFile {
  /** The count of rounds of each case in each job. A run with other rounds has no read. */
  readonly rounds: number;
  /** The ids of the runs that gave the jobs. */
  readonly runs: readonly string[];
  /** The A/A statistics of each job, with the label `<run>-<job>`. */
  readonly jobs: readonly JobAaStats[];
  readonly limits: AaLimits;
}

/** The records of the jobs of one earlier run. */
export interface BenchRun {
  readonly run: string;
  readonly jobs: readonly JobRecords[];
}

/**
 * This function gives the A/A limits of the jobs of earlier runs. The robust z of `aaLimits` drops a noisy job.
 *
 * @param runs - The records of each run.
 * @param rounds - The count of rounds of each case.
 * @returns The file `aa-limits.json`.
 * @throws An error when a case has other rounds, or when fewer than 5 quiet jobs stay.
 */
export function aaLimitsFile(runs: readonly BenchRun[], rounds: number): AaLimitsFile {
  const jobs = runs.flatMap((r) => r.jobs.map((j): JobAaStats => ({ job: `${r.run}-${j.job}`, cases: aaStats(j.aa) })));
  for (const job of jobs) {
    const other = job.cases.find((c) => c.rounds !== rounds);
    if (other !== undefined) throw new Error(`The case ${JSON.stringify(other.case)} of the job ${job.job} has ${other.rounds} rounds, not ${rounds}.`);
  }
  return { rounds, runs: runs.map((r) => r.run), jobs, limits: aaLimits(jobs) };
}

/** The options of a report. */
export interface ReportOptions {
  /** The value of `CONVOLVE_LIMIT` that the report examines. */
  readonly limit: number;
  /** The A/A limits of earlier runs. The noise cap on the A/A spread of each case comes from them. */
  readonly aa: AaLimitsFile | undefined;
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
  /** The noise cap from the A/A limits, or undefined when the report has no limits. */
  readonly noiseCap: number | undefined;
  /** The runs of the A/A limits, the count of their jobs and the jobs that `aaLimits` dropped. */
  readonly aa: { readonly runs: readonly string[]; readonly jobs: number; readonly dropped: readonly string[] } | undefined;
  readonly level: number;
  readonly jobs: readonly JobLength[];
  /** The largest least length of the jobs, or undefined when a job has no least length. */
  readonly worst: number | undefined;
  /** The largest limit that keeps the gain: the next length of the grid after the worst length. */
  readonly ceiling: number | undefined;
  /** The verdict of each case over the records of all jobs. */
  readonly cases: readonly CaseLimit[];
  /** The reads of the check line: a block decides before a no-read. */
  readonly reads: readonly GateRecordCase[];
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
  const noiseCap = options.aa === undefined ? undefined : aaLimitOf(options.aa.limits, undefined).noiseCap;
  const rounds = options.aa?.rounds;
  const sameRounds = rounds !== undefined && jobs.every((j) => aaStats(j.aa).every((c) => c.rounds === rounds));
  const level = options.level ?? 0.95;
  // With no limits, the cap 0 stops each pass, and the read of the limits gives no read.
  const verdict = pooledLimitVerdict(jobs, { limit: 1, caseLevel: level, aaFrom: "rounds", noiseCap: noiseCap ?? 0 });
  const lengths = verdict.jobs.map((j): JobLength => ({ job: j.job, ...leastLength(j.verdict.cases, options.limit) }));
  const known = lengths.map((j) => j.least);
  const worst = known.length > 0 && known.every((l) => l !== undefined) ? Math.max(...(known as number[])) : undefined;
  const grid = [...new Set(verdict.pooled.cases.map(lengthOf))].sort((x, y) => x - y);
  const ceiling = worst === undefined ? undefined : (grid.find((l) => l > worst) ?? worst);
  const enough = options.jobs ?? 5;
  const reads: GateRecordCase[] = [
    { case: `at least ${enough} jobs`, outcome: jobs.length >= enough ? "within" : "cannot decide" },
    { case: "A/A limits of earlier quiet runs", outcome: noiseCap === undefined ? "cannot decide" : "within" },
    { case: "the rounds of the A/A limits in each job", outcome: sameRounds ? "within" : "cannot decide" },
    ...lengths.map((j) => ({ case: `least length of job ${j.job}`, outcome: j.outcome })),
    { case: "CONVOLVE_LIMIT at least the worst length", outcome: worstRead(lengths), ...(worst === undefined ? {} : { value: worst, limit: options.limit, unit: "terms" }) },
    { case: "CONVOLVE_LIMIT keeps the gain", outcome: ceiling === undefined ? "cannot decide" : options.limit <= ceiling ? "within" : "beyond" },
    ...limitRecordCases({ limit: 1, cases: verdict.pooled.cases.filter((c) => lengthOf(c) >= options.limit) }),
  ];
  const outcome: LimitOutcome = reads.some((r) => isBlock(r.outcome)) ? "beyond" : reads.some((r) => r.outcome !== "within") ? "cannot decide" : "within";
  const value = worst === undefined ? "no worst length" : `the worst length ${worst} and the ceiling ${ceiling}`;
  const reason = `CONVOLVE_LIMIT is ${options.limit}, with ${value} over ${jobs.length} jobs. ${verdict.reason}`;
  const aa = options.aa === undefined ? undefined : { runs: options.aa.runs, jobs: options.aa.jobs.length, dropped: options.aa.limits.fallback.dropped.map((d) => d.job) };
  return { limit: options.limit, noiseCap, aa, level, jobs: lengths, worst, ceiling, cases: verdict.pooled.cases, reads, outcome, reason };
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
    `The claim of each case is "kronecker / schoolbook is at most 1", at the level ${r.level} with the noise cap ${r.noiseCap ?? "none"}.`,
    "",
    r.aa === undefined
      ? "The report has no A/A limits: commit `aa-limits.json` from 5 quiet jobs or more of earlier runs (`src/limits.ts`)."
      : `The noise cap comes from ${r.aa.jobs} jobs of the runs ${r.aa.runs.join(", ")}. The robust z dropped ${r.aa.dropped.length === 0 ? "no job" : r.aa.dropped.join(", ")}.`,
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
