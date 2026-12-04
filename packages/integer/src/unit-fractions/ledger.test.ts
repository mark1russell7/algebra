import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { classCover } from "./cover.ts";
import type { CheckResult } from "./check.ts";
import { checkLedger, ledger, ledgerCheck, type LedgerCheckOptions, ledgerHeader, ledgerLine, type LedgerScope, ledgerValues } from "./ledger.ts";
import { ERDOS_STRAUS, SIERPINSKI } from "./triple.ts";

const M = 840n;
const LAST = 100_000n;
const scopes: LedgerScope[] = [ERDOS_STRAUS, SIERPINSKI].map((problem) => ({ problem, modulus: M, open: classCover(problem, M).open, last: LAST }));

/** This function gives the text of the ledger of a scope. */
const ledgerText = (scope: LedgerScope): string => `${[ledgerHeader(scope), ...[...ledger(scope)].map(ledgerLine)].join("\n")}\n`;

describe("ledger", () => {
  it("gives a triple for each n up to 100,000 of the open classes, and the check accepts each line", () => {
    for (const scope of scopes) {
      const expected: bigint[] = [];
      for (let n = scope.problem.least; n <= LAST; n += 1n) if (scope.open.includes(n % M)) expected.push(n);
      const entries = [...ledger(scope)];
      expect(entries.map((e) => e.n)).toEqual(expected);
      expect(entries.filter((e) => e.triple === undefined)).toEqual([]);
      expect(checkLedger(scope, ledgerText(scope))).toEqual({ ok: true, failures: [] });
    }
    expect(scopes.map((s) => [...ledgerValues(s)].length)).toEqual([714, 1071]);
  });

  it("fails for each changed, missing, moved or extra line", () => {
    const rnd = random(401);
    for (const scope of scopes) {
      const lines = ledgerText(scope).trimEnd().split("\n");
      const check = (changed: readonly string[]): boolean => checkLedger(scope, `${changed.join("\n")}\n`).ok;
      for (let i = 0; i < 50; i += 1) {
        const at = 1 + rnd.below(lines.length - 1);
        const parts = (lines[at] ?? "").split(" ");
        const part = rnd.below(4);
        parts[part] = String(BigInt(parts[part] ?? "0") + 1n);
        expect(check(lines.map((l, j) => (j === at ? parts.join(" ") : l)))).toBe(false);
      }
      expect(check(lines.filter((_, j) => j !== 10))).toBe(false);
      expect(check(lines.slice(0, -1))).toBe(false);
      expect(check([...lines, lines.at(-1) ?? ""])).toBe(false);
      expect(check([lines[0] ?? "", lines[2] ?? "", lines[1] ?? "", ...lines.slice(3)])).toBe(false);
      expect(check([ledgerHeader({ ...scope, last: LAST + 1n }), ...lines.slice(1)])).toBe(false);
      expect(check(lines.map((l, j) => (j === 5 ? `${l.split(" ")[0] ?? ""} none` : l)))).toBe(false);
    }
  });

  it("starts at the least n of the problem", () => {
    const [first] = ledgerValues({ problem: ERDOS_STRAUS, modulus: M, open: [1n, 3n], last: 1000n });
    expect(first).toBe(3n);
  });
});

/** This function gives the parts of a text at random cuts, also inside a line. */
function cuts(text: string, seed: number): string[] {
  const rnd = random(seed);
  const parts: string[] = [];
  for (let at = 0; at < text.length; ) {
    const size = 1 + rnd.below(200);
    parts.push(text.slice(at, at + size));
    at += size;
  }
  return parts;
}

/** This function checks the text in parts with `ledgerCheck`. */
function checkParts(scope: LedgerScope, parts: readonly string[], options?: LedgerCheckOptions): CheckResult {
  const check = ledgerCheck(scope, options);
  for (const part of parts) check.write(part);
  return check.end();
}

describe("ledgerCheck", () => {
  it("gives the result of checkLedger for each cut of the text, for a good and a changed ledger", () => {
    const rnd = random(402);
    for (const scope of scopes) {
      const text = ledgerText(scope);
      const lines = text.trimEnd().split("\n");
      const texts = [text, text.trimEnd(), "", `${lines[0] ?? ""}\n`, `${text}\n`];
      for (let i = 0; i < 20; i += 1) {
        const at = 1 + rnd.below(lines.length - 1);
        texts.push(lines.map((l, j) => (j === at ? `${l.split(" ")[0] ?? ""} 1 2 3` : l)).join("\n"));
        texts.push(lines.filter((_, j) => j !== at).join("\n"));
      }
      for (const [i, changed] of texts.entries()) {
        expect(checkParts(scope, cuts(changed, i))).toEqual(checkLedger(scope, changed));
      }
    }
  });

  it("stops at a line longer than the line limit, and holds no more of it", () => {
    const [scope] = scopes;
    if (scope === undefined) throw new Error("no scope");
    const result = checkParts(scope, [ledgerHeader(scope), "\n", ...Array.from({ length: 100 }, () => "1".repeat(1000))], { lineLimit: 4096 });
    expect(result).toEqual({ ok: false, failures: ["The line 2 has more than 4096 characters."] });
  });

  it("keeps the failures up to the failure limit, and counts the others", () => {
    const [scope] = scopes;
    if (scope === undefined) throw new Error("no scope");
    const lines = ledgerText(scope).trimEnd().split("\n");
    const broken = lines.map((l, j) => (j === 0 ? l : `${l.split(" ")[0] ?? ""} 1 2 3`)).join("\n");
    const result = checkParts(scope, cuts(broken, 7), { failureLimit: 3 });
    expect(result.ok).toBe(false);
    expect(result.failures).toHaveLength(4);
    expect(result.failures[3]).toBe(`The check found ${String(lines.length - 4)} more failures.`);
    expect(checkLedger(scope, broken).failures).toHaveLength(lines.length - 1);
  });
});
