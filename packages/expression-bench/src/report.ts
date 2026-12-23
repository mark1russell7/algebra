/**
 * The report of the bench of A3. The claim of A3 is a limit: the time of `compileFloat` is at most 1.5 times the time
 * of the written function. `limitVerdict` of `@mark1russell7/rigor-bench` gives the verdict of all the cases, and of
 * the cases of each family.
 *
 * @packageDocumentation
 */
import { type Band, type CaseLimit, type GateRecordCase, type LimitOutcome, type PairedTime, limitRecordCases, limitVerdict, timeVerdict, type TimeVerdict } from "@mark1russell7/rigor-bench";
import { median } from "@mark1russell7/rigor-statistics";
import { BENCH_FAMILIES, type BenchFamily, familyOf } from "./cases.ts";

/** The limit of the claim of A3: the largest ratio of the time of `compileFloat` over the time of the written function. */
export const LIMIT = 1.5;

/** The limit of the prediction `algebra-A3-tape`: the ratio of the tape over the written function with a bound. */
export const BOUND_LIMIT = 5;

/**
 * The limit of the claim of A10 with the bound off: no more time than the module of Vex. The 10 percent is a margin for
 * the noise, because an equal arm with noise is not below 1.
 */
export const VEX_LIMIT = 1.1;

/** A limit verdict with its facts. A ratio is the time of `compileFloat` over the time of the written function. */
export interface Verdict {
  readonly outcome: LimitOutcome;
  readonly reason: string;
  readonly band: Band | undefined;
  /** The median of the ratios of the cases. */
  readonly medianRatio: number;
  readonly cases: readonly CaseLimit[];
}

/** The report of a run of the bench. */
export interface Report {
  readonly limit: number;
  /** The verdict of all the cases. The prediction `algebra-A12` scores this verdict. */
  readonly all: Verdict;
  /** The verdict of the cases of each family with records. */
  readonly families: readonly (Verdict & { readonly family: BenchFamily })[];
}

function verdict(ab: readonly PairedTime[], aa: readonly PairedTime[], limit: number): Verdict {
  const v = limitVerdict(ab, aa, { limit });
  return { outcome: v.outcome, reason: v.reason, band: v.band, medianRatio: median(v.cases.map((c) => c.ratio)), cases: v.cases };
}

/**
 * This function gives the report of the records `ab` and the A/A records `aa`.
 *
 * @param ab - The records of the pair `ab`.
 * @param aa - The records of the pair `aa`.
 * @param limit - The limit of the ratio.
 * @returns The verdict of all the cases and of each family.
 */
export function report(ab: readonly PairedTime[], aa: readonly PairedTime[], limit: number = LIMIT): Report {
  const families = BENCH_FAMILIES.flatMap((family) => {
    const g = ab.filter((r) => familyOf(r.case) === family);
    const h = aa.filter((r) => familyOf(r.case) === family);
    return g.length === 0 ? [] : [{ family, ...verdict(g, h, limit) }];
  });
  return { limit, all: verdict(ab, aa, limit), families };
}

/** The size groups of the report, by the count of the nodes of a document. The first 64 cases have none from 8 to 14 nodes. */
export const SIZE_GROUPS: readonly { readonly label: string; readonly low: number; readonly high: number }[] = [
  { label: "1 to 7 nodes", low: 1, high: 7 },
  { label: "8 to 14 nodes", low: 8, high: 14 },
  { label: "15 nodes or more", low: 15, high: Infinity },
];

/** The time verdict of the cases of one size group. */
export interface SizeRow {
  readonly label: string;
  readonly outcome: TimeVerdict["outcome"];
  readonly medianRatio: number;
  /** The count of the cases of the group. */
  readonly cases: number;
  /** The count of the cases with a ratio below 1. */
  readonly faster: number;
}

/** A time verdict of two arms, with the median ratio of the cases, for all the cases and for each family. */
export interface Speed {
  readonly outcome: TimeVerdict["outcome"];
  readonly medianRatio: number;
  readonly families: readonly { readonly family: BenchFamily; readonly outcome: TimeVerdict["outcome"]; readonly medianRatio: number }[];
}

const ratioOf = (v: TimeVerdict): number => median(v.cases.map((c) => c.ratio));

/**
 * This function gives the time verdict of arm `b` against arm `a`. A ratio below 1 tells that arm `b` is faster.
 *
 * @param ab - The records of the pair.
 * @param aa - The records of the pair `aa`.
 * @returns The verdict of all the cases and of each family.
 */
export function speed(ab: readonly PairedTime[], aa: readonly PairedTime[]): Speed {
  const all = timeVerdict(ab, aa);
  const families = BENCH_FAMILIES.flatMap((family) => {
    const g = ab.filter((r) => familyOf(r.case) === family);
    if (g.length === 0) return [];
    const v = timeVerdict(g, aa.filter((r) => familyOf(r.case) === family));
    return [{ family, outcome: v.outcome, medianRatio: ratioOf(v) }];
  });
  return { outcome: all.outcome, medianRatio: ratioOf(all), families };
}

/**
 * This function gives the time verdict of arm `b` against arm `a` for each size group with records.
 *
 * @param ab - The records of the pair.
 * @param aa - The records of the pair `aa`.
 * @param nodesOf - This function gives the count of the nodes of a case name.
 * @returns One row for each group with records.
 */
export function speedBySize(ab: readonly PairedTime[], aa: readonly PairedTime[], nodesOf: (name: string) => number): SizeRow[] {
  return SIZE_GROUPS.flatMap(({ label, low, high }) => {
    const inGroup = (r: PairedTime): boolean => nodesOf(r.case) >= low && nodesOf(r.case) <= high;
    const g = ab.filter(inGroup);
    if (g.length === 0) return [];
    const v = timeVerdict(g, aa.filter(inGroup));
    return [{ label, outcome: v.outcome, medianRatio: ratioOf(v), cases: v.cases.length, faster: v.cases.filter((c) => c.ratio < 1).length }];
  });
}

/** This function gives the size groups as Markdown. */
export function sizeMarkdown(rows: readonly SizeRow[]): string {
  return [
    "| Size | Verdict | Median ratio | Cases | Faster cases |",
    "| --- | --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.label} | ${r.outcome} | ${r.medianRatio.toFixed(3)} | ${r.cases} | ${r.faster} |`),
    "",
  ].join("\n");
}

/** The facts of a process that `compileRatio` reads. */
export interface CompileFacts {
  readonly case: string;
  readonly compile?: { readonly closures: number; readonly tape: number };
}

/**
 * This function gives the median, over the cases, of the compile time of the tape over the compile time of the closures.
 * The ratio of a case is the median of its processes.
 *
 * @param meta - The facts of the processes. A process without the field `compile` does not count.
 * @returns The median ratio, or null with no process that has the field.
 */
export function compileRatio(meta: readonly CompileFacts[]): number | null {
  const byCase = new Map<string, number[]>();
  for (const m of meta) {
    if (m.compile === undefined) continue;
    byCase.set(m.case, [...(byCase.get(m.case) ?? []), m.compile.tape / m.compile.closures]);
  }
  return byCase.size === 0 ? null : median([...byCase.values()].map((ratios) => median(ratios)));
}

/** This function gives the compile ratio as Markdown. */
export function compileMarkdown(ratio: number | null): string {
  return ratio === null ? "This run has no compile times.\n" : `The compile time of the tape over the compile time of the closures has a median of ${ratio.toFixed(3)}.\n`;
}

/** This function gives a time verdict as Markdown. */
export function speedMarkdown(s: Speed, title: string): string {
  const f = (x: number): string => x.toFixed(3);
  return [
    `${title}: **${s.outcome}**, median ratio ${f(s.medianRatio)}.`,
    "",
    "| Family | Verdict | Median ratio |",
    "| --- | --- | --- |",
    ...s.families.map((g) => `| ${g.family} | ${g.outcome} | ${f(g.medianRatio)} |`),
    "",
  ].join("\n");
}

/**
 * This function gives the reads of a limit report for the check line of `gateLine` of `@mark1russell7/rigor-bench`.
 * Each case keeps its outcome, so `beyond` is a block and `cannot decide` is a no-read.
 *
 * @param pair - The name of the pair, the prefix of each read.
 * @param r - The report of the pair.
 * @returns One read for each case, or one read for the pair when the verdict has no cases.
 */
export function limitReads(pair: string, r: Report): GateRecordCase[] {
  if (r.all.cases.length === 0) return [{ case: pair, outcome: r.all.outcome }];
  return limitRecordCases({ limit: r.limit, cases: r.all.cases }).map((c) => ({ ...c, case: `${pair} ${c.case}` }));
}

/**
 * This function gives the reads of a time verdict for the check line. The time verdict has no claim, so only
 * `cannot decide` is a no-read. The other time outcomes are reads, not blocks.
 *
 * @param pair - The name of the pair, the prefix of each read.
 * @param s - The time verdict of the pair.
 * @param sizes - The time verdict of each size group.
 * @returns One read for the pair, for each family and for each size group.
 */
export function speedReads(pair: string, s: Speed, sizes: readonly SizeRow[] = []): GateRecordCase[] {
  const read = (name: string, outcome: TimeVerdict["outcome"], value: number): GateRecordCase => ({ case: name, outcome: outcome === "cannot decide" ? outcome : "within", value, unit: "ratio" });
  return [read(pair, s.outcome, s.medianRatio), ...s.families.map((f) => read(`${pair} ${f.family}`, f.outcome, f.medianRatio)), ...sizes.map((g) => read(`${pair} ${g.label}`, g.outcome, g.medianRatio))];
}

/** This function gives the report as Markdown, for the summary of a run. */
export function markdown(r: Report, title: string = "A ratio is the time of compileFloat over the time of the written function. The claim of A3 is a ratio of at most 1.5."): string {
  const f = (x: number): string => x.toFixed(3);
  const band = (b: Band | undefined): string => (b === undefined ? "no A/A band" : `A/A band [${f(b.low)}, ${f(b.high)}]`);
  const lines: string[] = [
    title,
    "",
    `All the cases: **${r.all.outcome}**, median ratio ${f(r.all.medianRatio)}, ${band(r.all.band)}. ${r.all.reason}`,
    "",
    "| Family | Verdict | Median ratio | A/A band |",
    "| --- | --- | --- | --- |",
    ...r.families.map((g) => `| ${g.family} | ${g.outcome} | ${f(g.medianRatio)} | ${band(g.band)} |`),
    "",
    "| Case | Ratio | Interval | Bound | Outcome |",
    "| --- | --- | --- | --- | --- |",
    ...r.all.cases.map((c) => `| ${c.case} | ${f(c.ratio)} | [${f(c.low)}, ${f(c.high)}] | ${f(c.bound)} | ${c.outcome} |`),
    "",
  ];
  return lines.join("\n");
}
