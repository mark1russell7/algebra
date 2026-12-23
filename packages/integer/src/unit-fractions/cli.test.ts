import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("../../scripts/unit-fractions.ts", import.meta.url));

/** This function runs the script with an input, and gives its exit code and its output. */
function run(args: readonly string[], input: string): { code: number | null; out: string } {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8", env: {} });
  return { code: result.status, out: result.stdout };
}

const PROBLEM = { numerator: 4, least: 3, distinct: true, modulus: 840 };
const SCOPE = { ...PROBLEM, open: [1, 121, 169, 289, 361, 529], last: 5000 };

describe("the command line", () => {
  it("gives a cover that check-cover accepts, and refuses a wrong expectation", () => {
    const cover = run(["cover"], JSON.stringify({ ...PROBLEM, limit: 60 }));
    expect(cover.code).toBe(0);
    expect(run(["check-cover", JSON.stringify({ ...PROBLEM, open: SCOPE.open })], cover.out).code).toBe(0);
    expect(run(["check-cover", JSON.stringify({ ...PROBLEM, open: [1] })], cover.out).code).toBe(1);
  });

  it("gives a ledger that check-ledger accepts, and refuses a changed ledger", () => {
    const text = run(["ledger"], JSON.stringify(SCOPE));
    expect(text.code).toBe(0);
    expect(run(["check-ledger", JSON.stringify(SCOPE)], text.out).code).toBe(0);
    expect(run(["check-ledger", JSON.stringify(SCOPE)], text.out.replace(/\n121 /, "\n122 ")).code).toBe(1);
  });

  it("checks a ledger larger than its heap, because it reads the ledger part by part", () => {
    // The probe of the class: a check that reads its input as one string fails at its heap, or at the longest string of
    // V8. Here the heap is 24 MiB, and the ledger has 64 MiB. The ledger is wrong at its line 2, so the check is short.
    const header = run(["ledger"], JSON.stringify(SCOPE)).out.split("\n")[0] ?? "";
    const tail = Buffer.alloc(1024 * 1024, "7 8 9 10\n");
    const input = Buffer.concat([Buffer.from(`${header}\n4 1 2 3\n`), ...Array.from({ length: 64 }, () => tail)]);
    const result = spawnSync(process.execPath, ["--max-old-space-size=24", SCRIPT, "check-ledger", JSON.stringify(SCOPE)], { input, encoding: "utf8", env: {} });
    expect([result.status, result.stderr]).toEqual([1, "The line 2 has n = 4, not 121.\n"]);
  }, 30_000);

  it("gives the exit code 2 for a bad input", () => {
    expect(run(["cover"], "not json").code).toBe(2);
    expect(run(["unknown", "{}"], "").code).toBe(2);
  });
});
