import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { compileTape } from "@mark1russell7/expression";
import * as rules from "@mark1russell7/expression/bounds";
import { deriveSeed, random } from "@mark1russell7/rigor-generators";
import { app, type Expr, lit, ref } from "@mark1russell7/vex";
import { afterAll, describe, expect, it } from "vitest";
import { documentOf, type NumberRecord, recordModule, type VexCase, vexModule } from "./index.ts";

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "expression-bench-random-"));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

const PROGRAMS = 60;
const RECORDS = 40;
const FIELDS = ["a", "b", "c"] as const;
const UNARY = ["negate", "sqrt"] as const;
const BINARY = ["add", "subtract", "multiply", "divide", "min", "max"] as const;
/** Values that give an overflow, a quotient by zero, a signed zero or a result that is not a number. */
const SPECIAL = [0, -0, 1, -1, 0.1, 1e200, -1e200, Number.MAX_VALUE, Number.MIN_VALUE, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN];
const LITERALS = [0, 1, -1, 2, 0.1, 1e200];

type Random = ReturnType<typeof random>;
const pick = <T>(rnd: Random, from: readonly T[]): T => from[Math.min(from.length - 1, Math.floor(rnd.range(0, from.length)))] as T;

/** This function gives a scalar program of Vex. Each part of `known` can occur again, so the tape shares it. */
function programOf(rnd: Random, depth: number, known: Expr[]): Expr {
  const at = rnd.range(0, 1);
  if (depth === 0 || at < 0.1) return at < 0.03 ? lit(pick(rnd, LITERALS)) : ref(pick(rnd, FIELDS));
  if (known.length > 0 && at < 0.25) return pick(rnd, known);
  const part = (): Expr => programOf(rnd, depth - 1, known);
  const made = at < 0.4 ? app(pick(rnd, UNARY), part()) : app(pick(rnd, BINARY), part(), part());
  known.push(made);
  return made;
}

/** This function gives the records: one half has values from -100 to 100, and the other half has special values too. */
function recordsFor(rnd: Random): NumberRecord[] {
  const value = (i: number): number => (i % 2 === 1 && rnd.range(0, 1) < 0.6 ? pick(rnd, SPECIAL) : rnd.range(-100, 100));
  return Array.from({ length: RECORDS }, (_, i) => Object.fromEntries(FIELDS.map((name) => [name, value(i)])));
}

interface Loaded {
  readonly run: (records: readonly NumberRecord[], vars: object) => readonly unknown[];
  readonly emitted: (records: readonly NumberRecord[]) => readonly unknown[];
  readonly emittedBoundOf: (from: typeof rules) => (records: readonly NumberRecord[]) => readonly unknown[];
}

async function load(name: string, source: string): Promise<Loaded> {
  const file = path.join(folder, name);
  fs.writeFileSync(file, source);
  return (await import(pathToFileURL(file).href)) as Loaded;
}

const isError = (value: unknown): boolean => typeof value === "object" && value !== null && "vexError" in value;

describe("the code of emitTape in place of the scalar code of Vex", () => {
  it("gives the value or the error of the module of Vex, for random programs and special values", async () => {
    const count = { values: 0, errors: 0 };
    for (let seed = 1; seed <= PROGRAMS; seed++) {
      const rnd = random(deriveSeed(seed, "vex-random"));
      const program = programOf(rnd, 5, []);
      const document = documentOf(program);
      const c: VexCase = { name: `random/s${seed}`, family: "vex", seed, program, document, variables: FIELDS, points: [] };
      const records = recordsFor(rnd);
      const vex = (await load(`vex-${seed}.mjs`, vexModule(c))).run(records, {});
      const shared = await load(`shared-${seed}.mjs`, recordModule(c));
      const plain = shared.emitted(records);
      const bound = shared.emittedBoundOf(rules)(records);
      const tape = compileTape(document, { variables: FIELDS });
      if (!tape.ok) throw new Error(tape.error.reason);
      records.forEach((record, i) => {
        const at = `${JSON.stringify(program)} at ${FIELDS.map((name) => String(record[name])).join(", ")}`;
        if (isError(vex[i])) {
          count.errors++;
          expect(isError(plain[i]), at).toBe(true);
          expect(isError(bound[i]), at).toBe(true);
          return;
        }
        count.values++;
        // toBe compares with Object.is, so the sign of a zero counts.
        expect(plain[i], at).toBe(vex[i]);
        expect(bound[i], at).toStrictEqual(tape.value.evaluate(FIELDS.map((name) => record[name] as number)));
        expect((bound[i] as { readonly value: number }).value, at).toBe(vex[i]);
      });
    }
    // The records give the two outcomes many times, so the test does not pass on one of them alone.
    expect(count.values).toBeGreaterThan(500);
    expect(count.errors).toBeGreaterThan(300);
  });
});
