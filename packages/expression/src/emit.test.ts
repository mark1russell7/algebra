import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import * as rules from "./bounds-entry.ts";
import { BOUND_RULES, compileTape, type Document, emitTape, type EmitOptions, type Expression, type FloatResult, random } from "./index.ts";
import { docs, POINTS, randomPoint, RUNS, VARS } from "./oracle.test-helper.ts";

const folder = fs.mkdtempSync(path.join(os.tmpdir(), "expression-emit-"));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

/** The result of the code for a step that is not finite. */
const STOP = "stop";
type Run<R> = (v: readonly number[]) => R;
/** The four forms of a document: the value or the value with its bound, each with and without the check of each step. */
interface Forms {
  readonly plain: Run<number>;
  readonly guarded: Run<number | typeof STOP>;
  readonly bound: Run<FloatResult>;
  readonly guardedBound: Run<FloatResult | typeof STOP>;
}

const notFinite = `return ${JSON.stringify(STOP)};`;

function codeOf(doc: Document, options: EmitOptions): string {
  const made = options.bounds === false ? emitTape(doc, { ...options, bounds: false }) : emitTape(doc, { ...options, bounds: true });
  if (!made.ok) throw new Error(made.error.reason);
  const { statements, value } = made.value;
  return `(v) => { ${statements.join("\n")}\nreturn ${made.value.bounds ? `{ value: ${value}, error: ${made.value.error} }` : value}; }`;
}

let files = 0;
/** This function writes the code of each document to one module, and it imports the module. */
async function formsOf(list: readonly Document[]): Promise<readonly Forms[]> {
  const at = { variables: VARS };
  const one = (doc: Document): string =>
    `{ plain: ${codeOf(doc, { ...at, bounds: false })}, guarded: ${codeOf(doc, { ...at, bounds: false, notFinite })}, bound: ${codeOf(doc, at)}, guardedBound: ${codeOf(doc, { ...at, notFinite })} }`;
  const file = path.join(folder, `forms-${files++}.mjs`);
  fs.writeFileSync(file, `export default ({ ${BOUND_RULES.join(", ")} }) => [\n${list.map(one).join(",\n")}\n];\n`);
  const made = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as { readonly default: (r: typeof rules) => readonly Forms[] };
  return made.default(rules);
}

const x: Expression = { type: "var", value: VARS[0] as string };
const y: Expression = { type: "var", value: VARS[1] as string };
const num = (value: number): Expression => ({ type: "num", value });
const binary = ["add", "sub", "mul", "div", "min", "max", "lt", "le", "eq"] as const;
const over: Expression = { type: "mul", value: [x, num(1e300)] };
const shapes: readonly Document[] = [
  num(3),
  num(-0),
  num(-2.5),
  y,
  ...binary.map((type) => ({ type, value: [x, y] }) as Document),
  ...binary.map((type) => ({ type, value: [over, y] }) as Document),
  ...binary.map((type) => ({ type, value: [y, over] }) as Document),
  ...binary.map((type) => ({ type, value: [{ type: "neg", value: over }, num(-0)] }) as Document),
  { type: "neg", value: x },
  { type: "sub", value: [x, num(-3)] },
  ...[0, 1, 13, -7].flatMap((exp): Document[] => [x, over].map((base) => ({ type: "pow", value: { base, exp } }))),
  ...[2, 3, 4, 5].flatMap((index): Document[] => [x, over, num(-8)].map((radicand) => ({ type: "root", value: { radicand, index } }))),
  { type: "min", value: [{ type: "max", value: [over, num(1)] }, { type: "add", value: [over, y] }, num(7)] },
];

/** The values where an operation has no real result or an edge of the float range. */
const SPECIAL = [0, -0, 1, -1, 1e9, -1e9, 2 ** -1074, 2 ** 1023, Infinity, -Infinity, Number.NaN];

/** This function tells if each operation of a document gives a finite number at a point. It compiles each part alone. */
function finiteSteps(doc: Document, at: readonly number[]): boolean {
  const finite = (d: Document): boolean => {
    const made = compileTape(d, { variables: VARS, bounds: false });
    if (!made.ok) throw new Error(made.error.reason);
    return Number.isFinite(made.value.evaluate(at));
  };
  switch (doc.type) {
    case "num":
    case "var":
      return true;
    case "neg":
      return finiteSteps(doc.value, at) && finite(doc);
    case "root":
      return finiteSteps(doc.value.radicand, at) && finite(doc);
    case "pow": {
      // The power -n is the quotient 1 / base^n, so the positive power is a step too. No square is larger than that power.
      // The power 1 is the base, so it has no step.
      const { base, exp } = doc.value;
      const powers = [Math.abs(exp), exp].filter((n) => n !== 1);
      return finiteSteps(base, at) && powers.every((n) => finite({ type: "pow", value: { base, exp: n } }));
    }
    default: {
      // A list folds from the left, so each longer start of the list is one step.
      const parts = doc.value as readonly Expression[];
      return parts.every((p) => finiteSteps(p, at)) && parts.slice(1).every((_, i) => finite({ type: doc.type, value: parts.slice(0, i + 2) } as unknown as Document));
    }
  }
}

/** This function expects the four forms to agree with `compileTape` at each point. It gives the count of the stops. */
function agree(doc: Document, forms: Forms, points: readonly (readonly number[])[]): number {
  const made = compileTape(doc, { variables: VARS });
  if (!made.ok) throw new Error(made.error.reason);
  let stopped = 0;
  for (const at of points) {
    const want = made.value.evaluate(at);
    const where = `${JSON.stringify(doc)} at ${at.join(", ")}`;
    expect(forms.plain(at), where).toBe(want.value);
    expect(forms.bound(at), where).toStrictEqual(want);
    const finite = finiteSteps(doc, at);
    if (!finite) stopped++;
    expect(forms.guarded(at), where).toBe(finite ? want.value : STOP);
    expect(forms.guardedBound(at), where).toStrictEqual(finite ? want : STOP);
  }
  return stopped;
}

describe("emitTape", () => {
  it("gives the value and the bound of compileTape on random documents, and stops at each step that is not finite", async () => {
    const r = random(404);
    const list = docs(37, RUNS);
    const forms = await formsOf(list);
    let stopped = 0;
    for (const [i, doc] of list.entries()) {
      const points = Array.from({ length: POINTS }, () => randomPoint(r)).map((at) => VARS.map((v) => at[v] as number));
      stopped += agree(doc, forms[i] as Forms, points);
    }
    // The test is empty when no point has such a step, or when each point has it.
    expect(stopped).toBeGreaterThan(list.length / 20);
    expect(stopped).toBeLessThan((list.length * POINTS * 19) / 20);
  });

  it("gives the same at the edges of the float range, for each operation", async () => {
    const points = SPECIAL.flatMap((a) => SPECIAL.map((b) => [a, b, 0]));
    const forms = await formsOf(shapes);
    for (const [i, doc] of shapes.entries()) agree(doc, forms[i] as Forms, points);
  });

  const emit = (doc: Document, options: EmitOptions = {}) => {
    const made = emitTape(doc, { ...options, bounds: false });
    if (!made.ok) throw new Error(made.error.reason);
    return made.value;
  };
  const dx: Expression = { type: "sub", value: [x, y] };

  it("prints an equal part one time, and reads each variable one time with the reader of the caller", () => {
    expect(emit({ type: "mul", value: [dx, dx] }, { read: (name) => `r[${JSON.stringify(name)}]`, prefix: "p" })).toEqual({
      variables: ["x", "y"],
      bounds: false,
      statements: ['const p0 = r["x"];', 'const p1 = r["y"];', "const p2 = p0 - p1;", "const p3 = p2 * p2;"],
      value: "p3",
    });
  });

  it("has one check for a chain of operations that keep a value that is not finite", () => {
    const checks = (doc: Document): number => emit(doc, { notFinite: "stop();" }).statements.filter((s) => s.endsWith("stop();")).length;
    const more: Expression = { type: "add", value: [x, num(1)] };
    expect(checks({ type: "root", value: { radicand: { type: "add", value: [{ type: "mul", value: [dx, dx] }, num(1)] }, index: 2 } })).toBe(1);
    // A quotient can hide the value of its divisor, and a smallest value can hide each of its operands.
    expect(checks({ type: "div", value: [dx, more] })).toBe(2);
    expect(checks({ type: "min", value: [dx, more] })).toBe(2);
    expect(checks(x)).toBe(0);
    expect(checks({ type: "lt", value: [x, y] })).toBe(0);
  });

  it("names only the rules that the statements call, and a literal has no work", () => {
    const made = emitTape({ type: "mul", value: [x, num(2)] });
    expect(made.ok && made.value).toEqual({
      variables: ["x"],
      bounds: true,
      statements: ["const t0 = v[0];", "const t0e = t0 - t0 === 0 ? 0 : Infinity;", "const t2 = t0 * 2;", "const t2e = mulError(t2, t0, t0e, 2, 0);"],
      value: "t2",
      error: "t2e",
      rules: ["mulError"],
    });
    const literal = emitTape(num(-3));
    expect(literal.ok && literal.value).toMatchObject({ statements: [], value: "(-3)", error: "0", rules: [] });
  });

  it("refuses a variable with no position, and a prefix that is not an identifier", () => {
    expect(emitTape(y, { variables: ["x"] }).ok).toBe(false);
    for (const prefix of ["", "1t", "t;", "a b"]) expect(() => emitTape(x, { prefix }), prefix).toThrow(RangeError);
  });
});

describe("the entry /bounds", () => {
  it("has each rule that the code can call, and no other name", () => {
    expect(Object.keys(rules).toSorted()).toEqual([...BOUND_RULES].toSorted());
  });
});
