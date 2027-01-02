import { checkWorld } from "@mark1russell7/coeval";
import { describe, expect, it } from "vitest";
import { compileClosures, compileFloat, compileInterval, compileTape, type Document, type Expression, expressionMachine, type FloatFunction, nodesOf, type PlainFunction, random, summarize, TAPE, TAPE_ABOVE, TAPE_OPS, tapeProgram } from "./index.ts";
import { COLUMN_BLOCK } from "./tape.ts";
import { docs, POINTS, randomPoint, RUNS, VARS } from "./oracle.test-helper.ts";

const pair = (doc: Document): readonly [FloatFunction, FloatFunction] => {
  // The closures, by name: compileFloat gives the tape to a large document, and a tape against a tape tests nothing.
  const f = compileClosures(doc, { variables: VARS });
  const t = compileTape(doc, { variables: VARS });
  if (!f.ok || !t.ok) throw new Error("The document does not compile.");
  return [f.value, t.value];
};

/** This function expects the same value and the same bound, with `Object.is`, at one point. */
function same(doc: Document, [f, t]: readonly [FloatFunction, FloatFunction], values: readonly number[]): void {
  const a = f.evaluate(values);
  const b = t.evaluate(values);
  const where = `${JSON.stringify(doc)} at ${values.join(", ")}`;
  expect(Object.is(a.value, b.value), `value of ${where}: ${a.value}, ${b.value}`).toBe(true);
  expect(Object.is(a.error, b.error), `bound of ${where}: ${a.error}, ${b.error}`).toBe(true);
}

const x: Expression = { type: "var", value: VARS[0] as string };
const y: Expression = { type: "var", value: VARS[1] as string };
const num = (value: number): Expression => ({ type: "num", value });

describe("the choice of compileFloat", () => {
  const sumOf = (count: number): Expression => ({ type: "add", value: [x, x, ...Array.from({ length: count - 2 }, () => x)] });
  const nodes = (doc: Expression): number => {
    const s = summarize(doc);
    if (!s.ok) throw new Error(s.error.reason);
    return nodesOf(s.value);
  };
  const made = (doc: Expression): FloatFunction => {
    const f = compileFloat(doc, { variables: VARS });
    if (!f.ok) throw new Error(f.error.reason);
    return f.value;
  };

  it("uses the closures up to TAPE_ABOVE nodes, and the tape above", () => {
    const sizes = Array.from({ length: 29 }, (_, i) => sumOf(i + 2)).map((doc) => ({ doc, size: nodes(doc) }));
    expect(sizes.map((s) => s.size)).toEqual(expect.arrayContaining([TAPE_ABOVE, TAPE_ABOVE + 1]));
    for (const { doc, size } of sizes) expect(made(doc).engine, `${size} nodes`).toBe(size > TAPE_ABOVE ? "tape" : "closures");
  });

  it("gives the value and the bound of the closures on each side of the line", () => {
    for (const count of [2, 5, 9, 10, 20]) {
      const doc = sumOf(count);
      const closures = compileClosures(doc, { variables: VARS });
      if (!closures.ok) throw new Error(closures.error.reason);
      same(doc, [closures.value, made(doc)], VARS.map((_, i) => 0.1 * (i + 1)));
    }
  });

  it("names the form of each compile", () => {
    const closures = compileClosures(sumOf(2), { variables: VARS });
    const tape = compileTape(sumOf(2), { variables: VARS });
    expect(closures.ok && closures.value.engine).toBe("closures");
    expect(tape.ok && tape.value.engine).toBe("tape");
  });

  it("refuses a variable with no position on each side of the line", () => {
    for (const doc of [sumOf(2), sumOf(20)]) expect(compileFloat(doc, { variables: [] }).ok).toBe(false);
  });
});

/** The values where an operation has no real result or an edge of the float range. */
const SPECIAL = [0, -0, 1, -1, 2 ** -1074, 2 ** 1023, Infinity, -Infinity, Number.NaN];

describe("the verb tape", () => {
  it("has an evaluator of each kind", () => {
    expect(checkWorld(expressionMachine, [TAPE])).toEqual([]);
  });

  it("gives the value and the bound of the closures on random documents", () => {
    const r = random(202);
    for (const doc of docs(29, RUNS)) {
      const fns = pair(doc);
      for (let i = 0; i < POINTS; i++) {
        const at = randomPoint(r);
        same(doc, fns, VARS.map((v) => at[v] as number));
      }
    }
  });

  const shapes: readonly Document[] = [
    num(3),
    x,
    { type: "add", value: [x, y, num(0.1), x] },
    { type: "mul", value: [x, y, y] },
    { type: "min", value: [x, y, num(1)] },
    { type: "max", value: [y, x] },
    { type: "neg", value: x },
    { type: "sub", value: [x, y] },
    { type: "div", value: [x, y] },
    { type: "pow", value: { base: x, exp: 0 } },
    { type: "pow", value: { base: x, exp: 1 } },
    { type: "pow", value: { base: x, exp: 13 } },
    { type: "pow", value: { base: x, exp: -7 } },
    { type: "root", value: { radicand: x, index: 2 } },
    { type: "root", value: { radicand: x, index: 3 } },
    { type: "root", value: { radicand: x, index: 4 } },
    { type: "lt", value: [x, y] },
    { type: "le", value: [x, y] },
    { type: "eq", value: [x, y] },
  ];

  it("gives the value and the bound of the closures at the values with no real result", () => {
    for (const doc of shapes) {
      const fns = pair(doc);
      for (const a of SPECIAL) {
        for (const b of SPECIAL) same(doc, fns, VARS.map((_, i) => (i === 0 ? a : i === 1 ? b : 0)));
      }
    }
  });

  // 32 bits hold no index of 2^31 or more: 2^32 + 3 becomes 3, and 2^31 becomes a negative number.
  it.each([2 ** 31 - 1, 2 ** 31, 2 ** 31 + 1, 2 ** 32 + 3, Number.MAX_SAFE_INTEGER])("gives the root of the index %d for each size of the document", (index) => {
    const root: Expression = { type: "root", value: { radicand: x, index } };
    const large: Expression = { type: "add", value: [root, num(0), ...Array.from({ length: TAPE_ABOVE }, () => num(0))] };
    for (const doc of [root, large]) {
      const fns = pair(doc);
      const plain = compileTape(doc, { variables: VARS, bounds: false });
      if (!plain.ok) throw new Error(plain.error.reason);
      for (const a of [2, 0.5, 8, ...SPECIAL]) {
        const at = VARS.map((_, i) => (i === 0 ? a : 0));
        same(doc, fns, at);
        const want = fns[0].evaluate(at).value;
        expect(Object.is(plain.value.evaluate(at), want), `plain at ${a}`).toBe(true);
        expect(Object.is(plain.value.evaluateColumns(at.map((v) => Float64Array.of(v)), new Float64Array(1))[0], want), `columns at ${a}`).toBe(true);
      }
    }
    const made = compileFloat(large, { variables: VARS });
    const box = compileInterval(large, { variables: VARS });
    if (!made.ok || !box.ok) throw new Error("The document does not compile.");
    const at = VARS.map(() => 2);
    const { value, error } = made.value.evaluate(at);
    const [low, high] = box.value.evaluate(at) as readonly [number, number];
    expect(made.value.engine).toBe("tape");
    expect(value - error).toBeLessThanOrEqual(high);
    expect(value + error).toBeGreaterThanOrEqual(low);
  });

  it("keeps the code of a usual document in 32 bits", () => {
    const code = (index: number): unknown => {
      const made = tapeProgram({ type: "root", value: { radicand: x, index } }, { variables: VARS });
      return made.ok && made.value.tape.code;
    };
    expect(code(2 ** 31 - 1)).toBeInstanceOf(Int32Array);
    expect(code(2 ** 31)).toBeInstanceOf(Float64Array);
  });

  it("gives the same answer on a second call, because a call writes each register again", () => {
    const [, t] = pair({ type: "add", value: [{ type: "mul", value: [x, num(3)] }, y] });
    const values = VARS.map((_, i) => i + 1.5);
    const first = t.evaluate(values);
    t.evaluate(VARS.map(() => Number.NaN));
    expect(t.evaluate(values)).toEqual(first);
  });

  it("refuses a call with too few values, and a document with a variable that has no position", () => {
    const made = compileTape(x, { variables: [VARS[0] as string] });
    if (!made.ok) throw new Error(made.error.reason);
    expect(() => made.value.evaluate([])).toThrow(RangeError);
    expect(compileTape(y, { variables: [VARS[0] as string] }).ok).toBe(false);
  });
});

describe("the tape with the bound off", () => {
  const plain = (doc: Document): PlainFunction => {
    const made = compileTape(doc, { variables: VARS, bounds: false });
    if (!made.ok) throw new Error(made.error.reason);
    return made.value;
  };

  /** This function expects the value of the closures at each point, from each of the two forms. */
  const agrees = (doc: Document, points: readonly (readonly number[])[]): void => {
    const f = compileClosures(doc, { variables: VARS });
    if (!f.ok) throw new Error(f.error.reason);
    const p = plain(doc);
    const columns = VARS.map((_, i) => Float64Array.from(points, (at) => at[i] as number));
    const out = new Float64Array(points.length);
    expect(p.evaluateColumns(columns, out)).toBe(out);
    for (const [k, at] of points.entries()) {
      const want = f.value.evaluate(at).value;
      const where = `${JSON.stringify(doc)} at ${at.join(", ")}`;
      expect(Object.is(p.evaluate(at), want), `one point: ${where}`).toBe(true);
      expect(Object.is(out[k], want), `columns: ${where}`).toBe(true);
    }
  };

  it("gives the value of the closures on random documents, in the two forms", () => {
    const r = random(303);
    for (const doc of docs(31, RUNS)) {
      agrees(doc, Array.from({ length: POINTS }, () => randomPoint(r)).map((at) => VARS.map((v) => at[v] as number)));
    }
  });

  const binary = ["add", "sub", "mul", "div", "min", "max", "lt", "le", "eq"] as const;
  const shapes: readonly Document[] = [
    num(3),
    y,
    ...binary.map((type) => ({ type, value: [x, y] }) as Document),
    { type: "neg", value: x },
    ...[0, 1, 13, -7].map((exp): Document => ({ type: "pow", value: { base: x, exp } })),
    ...[2, 3, 4].map((index): Document => ({ type: "root", value: { radicand: x, index } })),
    { type: "div", value: [{ type: "sub", value: [x, y] }, { type: "add", value: [{ type: "sub", value: [x, y] }, num(1)] }] },
  ];

  it("gives the value of the closures at the values with no real result, for each operation", () => {
    const points = SPECIAL.flatMap((a) => SPECIAL.map((b) => VARS.map((_, i) => (i === 0 ? a : i === 1 ? b : 0))));
    for (const doc of shapes) agrees(doc, points);
  });

  it("gives each point one time on each side of the size of a block", () => {
    for (const count of [0, 1, COLUMN_BLOCK - 1, COLUMN_BLOCK, COLUMN_BLOCK + 1, 2 * COLUMN_BLOCK + 7]) {
      const points = Array.from({ length: count }, (_, k) => VARS.map((_v, i) => k + 0.1 * (i + 1)));
      for (const doc of shapes) agrees(doc, points);
    }
  });

  it("gives a number and no bound, and the default gives a bound", () => {
    const doc: Document = { type: "add", value: [x, num(0.1)] };
    const off = plain(doc);
    expect(off.bounds).toBe(false);
    expect(typeof off.evaluate(VARS.map(() => 0.2))).toBe("number");
    for (const options of [{ variables: VARS }, { variables: VARS, bounds: true as const }]) {
      const on = compileTape(doc, options);
      if (!on.ok) throw new Error(on.error.reason);
      expect(on.value.evaluate(VARS.map(() => 0.2)).error).toBeGreaterThan(0);
    }
  });

  it("refuses too few values, too few columns, a short column and a variable with no position", () => {
    const made = compileTape({ type: "add", value: [x, y] }, { variables: VARS.slice(0, 2), bounds: false });
    if (!made.ok) throw new Error(made.error.reason);
    expect(() => made.value.evaluate([1])).toThrow(RangeError);
    expect(() => made.value.evaluateColumns([new Float64Array(2)], new Float64Array(2))).toThrow(RangeError);
    expect(() => made.value.evaluateColumns([new Float64Array(2), new Float64Array(1)], new Float64Array(2))).toThrow(`The column of ${VARS[1]} `);
    expect(compileTape(y, { variables: [VARS[0] as string], bounds: false }).ok).toBe(false);
  });
});

describe("the size of a tape", () => {
  const sizes = (doc: Document): { loads: number; code: number; registers: number } => {
    const made = tapeProgram(doc, { variables: VARS });
    if (!made.ok) throw new Error(made.error.reason);
    const { loads, code, values } = made.value.tape;
    return { loads: loads.length / 2, code: code.length / TAPE_OPS.WIDTH, registers: values.length };
  };
  const d: Expression = { type: "sub", value: [x, y] };

  it("has one register for a part that occurs again, and for a literal that occurs again", () => {
    expect(sizes({ type: "mul", value: [d, d] })).toEqual({ loads: 2, code: 2, registers: 4 });
    expect(sizes({ type: "add", value: [{ type: "mul", value: [d, num(2)] }, { type: "div", value: [d, num(2)] }] })).toEqual({ loads: 2, code: 4, registers: 7 });
    // The two orders of a difference are two parts.
    expect(sizes({ type: "mul", value: [d, { type: "sub", value: [y, x] }] })).toEqual({ loads: 2, code: 3, registers: 5 });
  });

  it("has no instruction for a variable or a literal", () => {
    expect(sizes(x)).toEqual({ loads: 1, code: 0, registers: 1 });
    expect(sizes(num(3))).toEqual({ loads: 0, code: 0, registers: 1 });
    expect(sizes({ type: "add", value: [x, x] })).toEqual({ loads: 1, code: 1, registers: 2 });
  });
});
