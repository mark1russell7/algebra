import { random } from "@mark1russell7/rigor-generators";
import { gateRecord, type JobRecords, type PairedTime } from "@mark1russell7/rigor-bench";
import { describe, expect, it } from "vitest";
import { aaLimitsFile, report } from "./report.ts";

/** The rounds of each synthetic job. */
const ROUNDS = 9;

/**
 * This function gives the synthetic records of one job. Each case has its ratio kronecker / schoolbook of `ratios`. A
 * seeded noise of at most `noise` on a log scale changes each time. The A/A pair has the ratio 1 with the same noise.
 */
function job(label: number, ratios: Record<string, number>, noise = 0.005): JobRecords {
  const rnd = random(label + 1);
  const jitter = (): number => Math.exp((rnd.below(2001) / 1000 - 1) * noise);
  const records = (kind: "candidate" | "aa"): PairedTime[] =>
    Object.entries(ratios).flatMap(([name, ratio]) =>
      Array.from({ length: ROUNDS }, (_, i): PairedTime => {
        const round = label * ROUNDS + i;
        const a = 10 * jitter();
        return { case: name, round, first: round % 2 === 0 ? "a" : "b", a, b: 10 * (kind === "aa" ? 1 : ratio) * jitter() };
      }),
    );
  return { job: String(label), candidate: records("candidate"), aa: records("aa") };
}

/** Kronecker is slower at the length 8, the same at 16, and faster from the length 32. */
const RATIOS = {
  "n8-b16-square": 1.5,
  "n8-b64-square": 1.4,
  "n16-b16-square": 1,
  "n16-b64-square": 0.6,
  "n32-b16-square": 0.7,
  "n32-b64-square": 0.5,
  "n64-b16-square": 0.4,
  "n64-b64-square": 0.3,
};
const FIVE = [0, 1, 2, 3, 4].map((label) => job(label, RATIOS));
/** The A/A limits of the five jobs, as the file `aa-limits.json` of an earlier run gives them. */
const AA = aaLimitsFile([{ run: "t", jobs: FIVE }], ROUNDS);

describe("the report of the bench", () => {
  it("finds the least length of each job and passes a limit from the worst length to the next length", () => {
    for (const limit of [32, 64]) {
      const r = report(FIVE, { limit, aa: AA });
      expect(r.jobs.map((j) => j.least)).toEqual([32, 32, 32, 32, 32]);
      expect([r.worst, r.ceiling]).toEqual([32, 64]);
      expect(r.outcome).toBe("within");
    }
  });

  it("gives the reads as the cases of a gate record, with the ratio and the limit", () => {
    const { reads } = report(FIVE, { limit: 32, aa: AA });
    const record = gateRecord({ gate: "bench-integer", at: "2026-12-22T00:00:00Z", enforced: true, cases: reads });
    expect(record.outcome).toBe("pass");
    expect(record.cases).toContainEqual({ case: "CONVOLVE_LIMIT at least the worst length", outcome: "within", value: 32, limit: 32, unit: "terms" });
    expect(record.cases.find((c) => c.case === "n64-b16-square")).toMatchObject({ value: expect.closeTo(0.4, 1), limit: 1, unit: "ratio" });
  });

  it("blocks a limit at a length where kronecker is slower, and a limit that loses the gain", () => {
    for (const limit of [8, 128]) expect(report(FIVE, { limit, aa: AA }).outcome).toBe("beyond");
    const one = report(FIVE, { limit: 8, aa: AA }).reads.find((r) => r.case === "CONVOLVE_LIMIT at least the worst length");
    expect(one?.outcome).toBe("beyond");
    // At the length 16, kronecker takes the same time as schoolbook: the case cannot decide, and so does the limit 16.
    expect(report(FIVE, { limit: 16, aa: AA }).outcome).toBe("cannot decide");
    const two = report(FIVE, { limit: 128, aa: AA }).reads.find((r) => r.case === "CONVOLVE_LIMIT keeps the gain");
    expect(two?.outcome).toBe("beyond");
  });

  it("takes the worst job: a job that finds kronecker faster only from 64 sets the worst length", () => {
    const late = job(5, { ...RATIOS, "n32-b16-square": 1.2 });
    const r = report([...FIVE, late], { limit: 32, aa: AA });
    expect(r.jobs.find((j) => j.job === "5")?.least).toBe(64);
    expect(r.worst).toBe(64);
    expect(report([...FIVE, late], { limit: 64, aa: AA }).reads.find((x) => x.case === "least length of job 5")?.outcome).toBe("within");
  });

  it("gives no read, not a block, when a case above the crossover cannot decide", () => {
    // In run 47335877755 one noisy A/A round at the length 128 set the least length 256, and the limit 64 was blocked.
    const noisy = job(4, { ...RATIOS, "n32-b16-square": 0.995 });
    const r = report([...FIVE.slice(0, 4), noisy], { limit: 32, aa: AA });
    expect(r.jobs.find((j) => j.job === "4")).toMatchObject({ least: 64, slower: 8, outcome: "cannot decide" });
    expect(r.reads.find((x) => x.case === "CONVOLVE_LIMIT at least the worst length")?.outcome).toBe("cannot decide");
    expect(r.outcome).toBe("cannot decide");
    expect(report([...FIVE.slice(0, 4), noisy], { limit: 64, aa: AA }).outcome).toBe("within");
    expect(report([...FIVE.slice(0, 4), noisy], { limit: 8, aa: AA }).jobs.find((j) => j.job === "4")?.outcome).toBe("beyond");
  });

  it("has no read with fewer than 5 jobs or with a noisy job, and blocks when kronecker is slower at the longest length", () => {
    expect(report(FIVE.slice(0, 4), { limit: 32, aa: AA }).outcome).toBe("cannot decide");
    const noisy = report([...FIVE.slice(0, 4), job(4, RATIOS, 0.5)], { limit: 32, aa: AA });
    expect(noisy.outcome).not.toBe("within");
    const slower = report([...FIVE.slice(0, 4), job(4, { ...RATIOS, "n64-b64-square": 1.5 })], { limit: 32, aa: AA });
    expect(slower.jobs.find((j) => j.job === "4")).toMatchObject({ least: undefined, outcome: "beyond" });
    expect(slower.outcome).not.toBe("within");
  });

  it("has no read with no A/A limits, or with other rounds than the limits", () => {
    const none = report(FIVE, { limit: 32, aa: undefined });
    expect(none.noiseCap).toBeUndefined();
    expect(none.reads.find((x) => x.case === "A/A limits of earlier quiet runs")?.outcome).toBe("cannot decide");
    expect(none.outcome).toBe("cannot decide");
    const other = report(FIVE, { limit: 32, aa: { ...AA, rounds: 11 } });
    expect(other.reads.find((x) => x.case === "the rounds of the A/A limits in each job")?.outcome).toBe("cannot decide");
    expect(other.outcome).toBe("cannot decide");
  });

  it("makes the A/A limits of earlier runs, and drops a noisy job by its robust z", () => {
    expect(AA.jobs.map((j) => j.job)).toEqual(["t-0", "t-1", "t-2", "t-3", "t-4"]);
    expect(AA.limits.fallback.dropped).toEqual([]);
    expect(report(FIVE, { limit: 32, aa: AA }).aa).toEqual({ runs: ["t"], jobs: 5, dropped: [] });
    const six = aaLimitsFile([{ run: "t", jobs: [...FIVE, job(5, RATIOS, 0.5)] }], ROUNDS);
    expect(six.limits.fallback.dropped.map((d) => d.job)).toEqual(["t-5"]);
    expect(six.limits.fallback.noiseCap.limit).toBe(AA.limits.fallback.noiseCap.limit);
    expect(() => aaLimitsFile([{ run: "t", jobs: FIVE }], 11)).toThrow(/has 9 rounds, not 11/);
    expect(() => aaLimitsFile([{ run: "t", jobs: FIVE.slice(0, 4) }], ROUNDS)).toThrow(/5 jobs or more/);
  });
});
