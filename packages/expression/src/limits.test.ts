/**
 * The limits and the refusals of the package: each limit has a stated answer in place of an exception or a long run, and
 * each bad input has one error for all evaluators.
 */
import { check, type Machine, makeContext, prepare, type Result } from "@mark1russell7/coeval";
import * as B from "@algebra/bigfloat";
import * as Q from "@mark1russell7/rational";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addVerb,
  BALL,
  BIGFLOAT,
  type CompileOptions,
  compileBall,
  compileBigfloat,
  compileClosures,
  compileExact,
  compileFloat,
  compileInterval,
  compileStatic,
  compileTape,
  decideBall,
  decideBigfloat,
  decideExact,
  decideFloat,
  decideInterval,
  DEPTH_LIMIT,
  type Document,
  documentSchema,
  EXACT,
  EXACT_BITS,
  type Expression,
  expressionMachine,
  FLOAT,
  fold,
  INTERVAL,
  type KindName,
  KINDS,
  MAX_PRECISION,
  MAX_ROOT_INDEX,
  NO_CLAIM,
  PART_COUNTS,
  random,
  randomComparison,
  randomExpression,
  readDocument,
  signOfBall,
  signOfBigfloat,
  signOfExact,
  signOfFloat,
  signOfInterval,
  STATIC,
  staticBound,
  SUMMARY,
  summarize,
  TAPE,
} from "./index.ts";
import { add, c, div, docs, LONG, made, mul, n, pow, randomPoint, root, RUNS, sub, VARS } from "./oracle.test-helper.ts";

/** A call of a compiled document at a point, with one form for each evaluator. */
type Call = (values: readonly number[]) => unknown;
type Compile = (doc: Document, options?: CompileOptions) => Result<{ readonly variables: readonly string[]; readonly call: Call }>;

/** This function gives one form to a compile function. */
const one =
  <F extends { readonly variables: readonly string[] }>(compile: (doc: Document, options?: CompileOptions) => Result<F>, call: (f: F, values: readonly number[]) => unknown): Compile =>
  (doc, options) => {
    const f = compile(doc, options);
    return f.ok ? { ok: true, value: { variables: f.value.variables, call: (values) => call(f.value, values) } } : f;
  };

const EVALUATORS: readonly (readonly [string, Compile])[] = [
  ["closures", one(compileClosures, (f, v) => f.evaluate(v))],
  ["tape", one((doc, options) => compileTape(doc, { ...options }), (f, v) => f.evaluate(v))],
  ["plain tape", one((doc, options) => compileTape(doc, { ...options, bounds: false }), (f, v) => f.evaluate(v))],
  ["compileFloat", one(compileFloat, (f, v) => f.evaluate(v))],
  ["interval", one(compileInterval, (f, v) => f.evaluate(v))],
  ["static", one(compileStatic, (f, v) => f.evaluate(v))],
  ["ball", one(compileBall, (f, v) => f.evaluate(v))],
  ["exact", one(compileExact, (f, v) => f.evaluate(v))],
  ["bigfloat", one(compileBigfloat, (f, v) => f.evaluate(v, 64))],
];
const VERBS = [SUMMARY, FLOAT, TAPE, INTERVAL, STATIC, BALL, EXACT, BIGFLOAT];

/** This function evaluates a node with a verb of a machine, with no look at the schema. */
const evaluate = (machine: Machine, doc: { readonly type: string; readonly value: unknown }, verb: string): Result<unknown> =>
  prepare(machine, doc as Document, { verb, fold: false }).evaluate(makeContext({}));

/** The time limit of a test whose fault is a call that has no end in practice. A busy computer does not reach it. */
const NO_END = 60_000;

/** This function gives a chain of `depth` negations. */
function chain(depth: number): Expression {
  let doc: Expression = n("x");
  for (let i = 0; i < depth; i++) doc = { type: "neg", value: doc };
  return doc;
}

describe("the size of an exact value", () => {
  it("stops a large power before the product", () => {
    const f = made(compileExact(pow(n("x"), 1e9)));
    expect(f.evaluate([0.1])).toBe(NO_CLAIM);
    expect(f.evaluate([0])).toEqual(Q.ZERO);
    expect(f.evaluate([1])).toEqual(Q.ONE);
    expect(f.evaluate([-1])).toEqual(Q.ONE);
    expect(made(compileExact(pow(n("x"), -1e9 - 1))).evaluate([-1])).toEqual(Q.rational(-1n));
    expect(made(compileExact(pow(n("x"), -1e9))).evaluate([0])).toBeNull();
  });

  it("keeps each power up to EXACT_BITS", () => {
    const f = (exp: number) => made(compileExact(pow(c(2), exp))).evaluate([]);
    expect(f(EXACT_BITS - 1)).toEqual(Q.rational(1n << BigInt(EXACT_BITS - 1)));
    expect(f(EXACT_BITS + 1)).toBe(NO_CLAIM);
  });

  it("gives an answer for a large index of a root", () => {
    const f = (index: number) => made(compileExact(root(n("x"), index)));
    for (const index of [1e6, 2 ** 31, 2 ** 32 + 3, 2 ** 53 - 1]) {
      expect(f(index).evaluate([2]), `${index}`).toBe(NO_CLAIM);
      expect(f(index).evaluate([0]), `${index}`).toEqual(Q.ZERO);
      expect(f(index).evaluate([1]), `${index}`).toEqual(Q.ONE);
      expect(f(index).evaluate([-1]), `${index}`).toEqual(index % 2 === 0 ? null : Q.rational(-1n));
    }
    expect(made(compileExact(root(pow(c(2), 1000), 1000))).evaluate([])).toEqual(Q.rational(2n));
  });
});

describe("the limits of bigfloat", () => {
  it("gives no claim for an index above MAX_ROOT_INDEX", () => {
    const f = (index: number) => made(compileBigfloat(root(n("x"), index)));
    expect(f(1e6).evaluate([2], 53)).toBe(NO_CLAIM);
    expect(f(MAX_ROOT_INDEX + 1).evaluate([2], 53)).toBe(NO_CLAIM);
    expect(f(MAX_ROOT_INDEX).evaluate([2], 53)).not.toBe(NO_CLAIM);
    expect(f(1e6).evaluate([-2], 53)).toBeNull();
  });

  it("refuses a precision above MAX_PRECISION", () => {
    const f = made(compileBigfloat(add(n("x"), c(1))));
    expect(() => f.evaluate([1], MAX_PRECISION + 1)).toThrow(RangeError);
    expect(f.evaluate([1], MAX_PRECISION)).toMatchObject({ error: { sign: 0 } });
  });

  it("gives no claim for an exponent out of range, and keeps each other error", () => {
    const f = made(compileBigfloat(pow(n("x"), 2 ** 45)));
    expect(f.evaluate([Number.MAX_VALUE], 53)).toBe(NO_CLAIM);
    expect(() => made(compileBigfloat(add(n("x"), c(1)))).evaluate([1], 0)).toThrow(RangeError);
  });

  it("gives no claim when only the width has an exponent out of range", () => {
    // x / 3 - x / 3 is an interval from a negative to a positive end. The product with y and z moves the two ends to the limit.
    const f = made(compileBigfloat(mul(sub(div(n("x"), c(3)), div(n("x"), c(3))), n("y"), n("z"))));
    const answers = Array.from({ length: 200 }, (_, d) => f.evaluate([1, { ...B.fromNumber(1), exponent: B.MAX_EXPONENT }, 2 ** d], 53));
    const claims = answers.filter((r) => r !== NO_CLAIM).length;
    expect(claims).toBeGreaterThan(0);
    expect(claims).toBeLessThan(answers.length);
  });
});

describe("a valid document at a finite point", () => {
  it("gives a result of each evaluator, and the float programs agree, also with near-degenerate exponents and indices", () => {
    const rnd = random(61);
    const options = { degenerateWholes: 0.5, maxDepth: 3 };
    const same = (a: number, b: number): boolean => Object.is(a, b);
    for (let i = 0; i < RUNS; i++) {
      const doc: Document = rnd() < 0.2 ? randomComparison(rnd, options) : randomExpression(rnd, options);
      const at = randomPoint(rnd);
      const values = VARS.map((v) => at[v] as number);
      const where = JSON.stringify({ doc, values });
      for (const [name, compile] of EVALUATORS) expect(() => made(compile(doc, { variables: VARS })).call(values), `${name} ${where}`).not.toThrow();
      const closures = made(compileClosures(doc, { variables: VARS })).evaluate(values);
      const tape = made(compileTape(doc, { variables: VARS })).evaluate(values);
      const plain = made(compileTape(doc, { variables: VARS, bounds: false }));
      const columns = plain.evaluateColumns(values.map((v) => Float64Array.of(v)), new Float64Array(1));
      const ball = made(compileBall(doc, { variables: VARS })).evaluate(values);
      expect(same(tape.value, closures.value) && same(tape.error, closures.error), `tape ${where}`).toBe(true);
      expect(same(plain.evaluate(values), closures.value), `plain ${where}`).toBe(true);
      expect(same(columns[0] as number, closures.value), `columns ${where}`).toBe(true);
      expect(same(ball.mid, closures.value), `ball ${where}`).toBe(true);
    }
  }, LONG);
});

describe("the midpoint of a ball", () => {
  it("is the float truth value for a comparison with an open side", () => {
    const open = div(c(1), sub(n("x"), n("x")));
    for (const type of ["lt", "le", "eq"] as const) {
      for (const value of [[open, c(1)], [c(1), open]] as const) {
        const doc: Document = { type, value };
        const ball = made(compileBall(doc)).evaluate([2]);
        expect(ball.rad).toBe(Infinity);
        expect(ball.mid).toBe(made(compileFloat(doc)).evaluate([2]).value);
      }
    }
  });
});

describe("a large document", () => {
  const names = (count: number): Expression[] => Array.from({ length: count }, (_, i) => n(`v${i}`));
  const sum = (parts: readonly Expression[]): Document => ({ type: "add", value: parts as unknown as [Expression, Expression] });

  it("has a summary and a tape for a flat sum of 200,000 parts", () => {
    const doc = sum(Array.from({ length: 200_000 }, () => c(1)));
    expect(made(summarize(doc))).toMatchObject({ degree: 0, free: [], bounds: [200_000, 200_000] });
    expect(made(compileFloat(doc)).evaluate([])).toMatchObject({ value: 200_000 });
  });

  it("has a cost that does not grow with the square of the count of the variables", () => {
    // A union one by one makes 10^10 steps here, and the balanced union makes 3 * 10^6.
    const doc = sum(names(150_000));
    expect(made(summarize(doc)).free).toHaveLength(150_000);
    expect(made(compileFloat(doc)).variables).toHaveLength(150_000);
  }, NO_END);

  it("gives the error #DEPTH! in each evaluator, and no exception", () => {
    for (const [name, compile] of EVALUATORS) {
      expect(compile(chain(DEPTH_LIMIT)).ok, name).toBe(true);
      expect(compile(chain(DEPTH_LIMIT + 1)), name).toMatchObject({ ok: false, error: { code: "#DEPTH!" } });
      expect(compile(chain(100_000)), name).toMatchObject({ ok: false, error: { code: "#DEPTH!" } });
    }
  });
});

describe("a value from outside", () => {
  it("has the depth limit of the evaluators in the schema, with an issue and no exception", () => {
    expect(documentSchema.safeParse(chain(DEPTH_LIMIT)).success).toBe(true);
    for (const depth of [DEPTH_LIMIT + 1, 100_000]) {
      const r = documentSchema.safeParse(chain(depth));
      expect(r.success).toBe(false);
      expect(r.error?.issues[0]?.message).toBe(`The document is deeper than ${DEPTH_LIMIT} levels.`);
    }
  });

  it("gives a document or an error from readDocument", () => {
    for (const doc of docs(62, 200)) expect(readDocument(JSON.parse(JSON.stringify(doc)))).toEqual({ ok: true, value: doc });
    expect(readDocument(chain(DEPTH_LIMIT + 1))).toMatchObject({ ok: false, error: { code: "#DEPTH!" } });
    expect(readDocument(add(n("x"), n("1x")))).toMatchObject({ ok: false, error: { code: "#VALUE!", reason: expect.stringContaining("at value.1.value") as string } });
    const cycle: { type: string; value: unknown } = { type: "neg", value: undefined };
    cycle.value = cycle;
    for (const bad of [undefined, null, 3, "x", [], {}, { type: "neg" }]) expect(readDocument(bad), JSON.stringify(bad)).toMatchObject({ ok: false, error: { code: "#VALUE!" } });
    expect(readDocument(cycle)).toMatchObject({ ok: false, error: { code: "#DEPTH!" } });
  });

  it.each(["x\n", "x-", "x y", "", "é", "9"])("refuses the variable name %j", (name) => {
    expect(documentSchema.safeParse({ type: "var", value: name }).success).toBe(false);
  });
});

describe("the count of the parts", () => {
  it("has the same answer in the schema, in the check of each verb and in each evaluator", () => {
    const withParts = (kind: KindName, count: number): Document => ({ type: kind, value: Array.from({ length: count }, () => c(1)) }) as unknown as Document;
    for (const kind of KINDS.filter((k) => PART_COUNTS[k][0] === 2)) {
      const [least, most] = PART_COUNTS[kind];
      for (const count of [0, 1, 2, 3, 4]) {
        const doc = withParts(kind, count);
        const good = count >= least && count <= most;
        expect(documentSchema.safeParse(doc).success, `${kind} of ${count}`).toBe(good);
        for (const verb of VERBS) {
          const r = evaluate(expressionMachine, doc, verb);
          if (good) expect(r.ok, `${verb} of ${kind} of ${count}`).toBe(true);
          else expect(r, `${verb} of ${kind} of ${count}`).toMatchObject({ ok: false, error: { code: "#VALUE!", reason: expect.stringContaining(`${kind} needs 2 parts`) as string } });
        }
        for (const [name, compile] of EVALUATORS) expect(compile(doc).ok, `${name} of ${kind} of ${count}`).toBe(good);
      }
    }
  });
});

describe("the names of the variables", () => {
  const odd = ["constructor", "toString", "valueOf", "__proto__", "hasOwnProperty"];

  it.each(odd)("can be %s", (name) => {
    const doc = add(n(name), c(1));
    expect(made(staticBound(doc)).enclosure).toEqual([-Infinity, Infinity]);
    expect(made(summarize(doc)).bounds).toEqual([-Infinity, Infinity]);
    const bounds = JSON.parse(`{ "${name}": [0, 1] }`) as Record<string, readonly [number, number]>;
    expect(made(staticBound(doc, { bounds })).enclosure).toEqual([1, 2]);
    expect(made(summarize(doc, { bounds })).bounds).toEqual([1, 2]);
    for (const [evaluator, compile] of EVALUATORS) {
      const f = made(compile(doc));
      expect(f.variables, evaluator).toEqual([name]);
      expect(() => f.call([1]), evaluator).not.toThrow();
    }
    expect(made(compileFloat(doc)).evaluate([1]).value).toBe(2);
  });

  it("must not occur two times in the order of the values", () => {
    for (const [name, compile] of EVALUATORS) {
      expect(compile(add(n("x"), n("y")), { variables: ["x", "y", "x"] }), name).toMatchObject({ ok: false, error: { code: "#NAME?", reason: expect.stringContaining("x") as string } });
      expect(compile(add(n("x"), n("y")), { variables: ["x"] }), name).toMatchObject({ ok: false, error: { code: "#NAME?", reason: expect.stringContaining("y") as string } });
    }
  });
});

describe("the values of a call", () => {
  it("can be more than the variables, and not fewer", () => {
    for (const [name, compile] of EVALUATORS) {
      const f = made(compile(sub(n("x"), n("y"))));
      expect(f.call([5, 3, 9]), name).toEqual(f.call([5, 3]));
      expect(() => f.call([5]), name).toThrow(RangeError);
    }
  });

  it("give a RangeError with the name of a variable that has a hole", () => {
    const holed = [1, undefined] as unknown as number[];
    const docsOfY: Document[] = [n("y"), add(n("x"), n("y")), pow(n("y"), 2), { type: "lt", value: [n("x"), n("y")] }, { type: "min", value: [n("x"), n("y")] }, mul(add(n("x"), n("y")), add(n("x"), c(1)), add(n("y"), c(2)))];
    for (const [name, compile] of EVALUATORS) {
      if (name === "plain tape") continue; // its own case is below
      for (const doc of docsOfY) expect(() => made(compile(doc, { variables: ["x", "y"] })).call(holed), `${name} ${JSON.stringify(doc)}`).toThrow("The variable y has no value.");
      // A hole for a variable that the document does not read is legal.
      expect(() => made(compile(n("x"), { variables: ["x", "y"] })).call(holed), name).not.toThrow();
    }
    const plainDocs = [...docsOfY, pow(n("y"), 0), add(pow(n("y"), 0), c(1)), root(n("y"), 3), root(n("y"), 5), { type: "eq", value: [n("x"), n("y")] } as Document];
    for (const doc of plainDocs) expect(() => made(compileTape(doc, { variables: ["x", "y"], bounds: false })).evaluate(holed), JSON.stringify(doc)).toThrow("The variable y has no value.");
    const plain = made(compileTape(add(n("x"), n("y")), { bounds: false }));
    expect(() => plain.evaluateColumns([new Float64Array(1)], new Float64Array(1))).toThrow(RangeError);
  });

  it("are not the result of the interval evaluator: the result is a copy", () => {
    const given: [number, number] = [0, 1];
    const got = made(compileInterval(n("x"))).evaluate([given]);
    expect(got).toEqual([0, 1]);
    given[1] = 5;
    expect(got).toEqual([0, 1]);
  });
});

describe("the bounds of the variables", () => {
  it.each([
    ["in the wrong order", [2, 1]],
    ["with NaN", [Number.NaN, 1]],
    ["at an infinite point", [Infinity, Infinity]],
    ["of one end", [1]],
    ["of a number", 3],
  ])("%s give the error #VALUE! with the name in both functions", (_, bad) => {
    const bounds = { y: bad } as unknown as Record<string, readonly [number, number]>;
    const error = { ok: false, error: { code: "#VALUE!", reason: expect.stringContaining("the variable y") as string } };
    expect(summarize(add(n("x"), n("y")), { bounds })).toMatchObject(error);
    expect(staticBound(add(n("x"), n("y")), { bounds })).toMatchObject(error);
    // Bounds of a variable that the document does not have change nothing.
    expect(summarize(n("x"), { bounds }).ok && staticBound(n("x"), { bounds }).ok).toBe(true);
  });
});

describe("the decide functions", () => {
  const ONE = B.fromNumber(1);
  const ZERO = B.fromNumber(0);
  const TWO = B.fromNumber(2);

  it("decide only the values 1 and 0", () => {
    expect([1, 0, 2, 0.5, -1].map((value) => decideFloat({ value, error: 0 }))).toEqual([true, false, "undecided", "undecided", "undecided"]);
    expect([1, 0, 2, 0.5, -1].map((mid) => decideBall({ mid, rad: 0 }))).toEqual([true, false, "undecided", "undecided", "undecided"]);
    expect([1, 0].map((value) => [decideFloat({ value, error: 1 }), decideBall({ mid: value, rad: Infinity })])).toEqual([["undecided", "undecided"], ["undecided", "undecided"]]);
    expect(([[1, 1], [0, 0], [0, 1], [2, 2], [-1, -1], [1, 2], null, NO_CLAIM] as const).map((r) => decideInterval(r))).toEqual([true, false, ...Array.from({ length: 6 }, () => "undecided")]);
    const big = [[ONE, ONE], [ZERO, ZERO], [ZERO, ONE], [TWO, TWO], [ONE, TWO]] as const;
    expect([...big.map(([low, high]) => decideBigfloat({ low, high })), decideBigfloat(null), decideBigfloat(NO_CLAIM)]).toEqual([true, false, ...Array.from({ length: 5 }, () => "undecided")]);
    expect(([Q.ONE, Q.ZERO, Q.rational(2n), Q.rational(1n, 2n), null, NO_CLAIM] as const).map((r) => decideExact(r))).toEqual([true, false, ...Array.from({ length: 4 }, () => "undecided")]);
  });

  it("give the sign only when the result proves it", () => {
    expect([[3, 1], [-3, 1], [1, 1], [0, 0], [-0, 0], [1, Infinity], [Number.NaN, Infinity], [2, 0]].map(([value, error]) => signOfFloat({ value: value as number, error: error as number }))).toEqual([1, -1, "undecided", 0, 0, "undecided", "undecided", 1]);
    expect([[3, 1], [-3, 1], [1, 1], [0, 0]].map(([mid, rad]) => signOfBall({ mid: mid as number, rad: rad as number }))).toEqual([1, -1, "undecided", 0]);
    expect(([[1, 2], [-2, -1], [0, 1], [0, 0], [-1, 1], null, NO_CLAIM] as const).map((r) => signOfInterval(r))).toEqual([1, -1, "undecided", 0, "undecided", "undecided", "undecided"]);
    expect([{ low: ONE, high: TWO }, { low: ZERO, high: ZERO }, { low: ZERO, high: ONE }, null, NO_CLAIM].map((r) => signOfBigfloat(r as Parameters<typeof signOfBigfloat>[0]))).toEqual([1, 0, "undecided", "undecided", "undecided"]);
    expect(([Q.rational(-1n, 3n), Q.ZERO, Q.ONE, null, NO_CLAIM] as const).map((r) => signOfExact(r))).toEqual([-1, 0, 1, "undecided", "undecided"]);
  });

  it("agree with the exact evaluator on the corpus", () => {
    const rnd = random(63);
    let decided = 0;
    for (const doc of docs(64, Math.min(RUNS, 1000))) {
      const at = randomPoint(rnd);
      const values = VARS.map((v) => at[v] as number);
      const options = { variables: VARS };
      const exact = made(compileExact(doc, options)).evaluate(values);
      if (exact === null || exact === NO_CLAIM) continue;
      const f = made(compileFloat(doc, options)).evaluate(values);
      const i = made(compileInterval(doc, options)).evaluate(values);
      const b = made(compileBall(doc, options)).evaluate(values);
      const where = JSON.stringify({ doc, values });
      for (const sign of [signOfFloat(f), signOfInterval(i), signOfBall(b)]) if (sign !== "undecided") expect(sign, where).toBe(signOfExact(exact));
      const truth = decideExact(exact);
      for (const t of [decideFloat(f), decideInterval(i), decideBall(b)]) {
        if (t === "undecided") continue;
        expect(t, where).toBe(truth);
        decided++;
      }
    }
    expect(decided).toBeGreaterThan(0);
  });
});

describe("addVerb", () => {
  const DEGREES = "test-nodes";
  const machine = addVerb<number>(expressionMachine, DEGREES, {
    constant: () => 1,
    variable: () => 1,
    node: (kind, parts) => (kind === "div" ? null : kind === "root" ? NO_CLAIM : 1 + parts.reduce((a, b) => a + b, 0)),
  });

  it("adds a verb to each kind, and keeps the verbs of the package", () => {
    for (const doc of docs(65, 200)) {
      expect(check(machine, doc, { verb: DEGREES })).toEqual([]);
      expect(check(machine, doc, { verb: SUMMARY })).toEqual([]);
      const open = fold<boolean | "none">(doc, { other: (e, parts) => (parts.includes("none") ? "none" : parts.includes(true) ? true : e.type === "div" ? "none" : e.type === "root") });
      const count = fold<number>(doc, { other: (_, parts) => 1 + parts.reduce((a, b) => a + b, 0) });
      expect(made(evaluate(machine, doc, DEGREES))).toEqual(open === "none" ? null : open ? NO_CLAIM : count);
    }
  });

  it("has the count check of the package", () => {
    expect(evaluate(machine, { type: "sub", value: [c(1)] }, DEGREES)).toMatchObject({ ok: false, error: { code: "#VALUE!" } });
  });
});

describe("the source", () => {
  it("has no eval and no new Function in each file that is not a test", () => {
    const files = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".ts") && !f.includes(".test"));
    expect(files).toEqual(expect.arrayContaining(["ball.ts", "exact.ts", "float.ts", "static-bound.ts", "tape.ts"]));
    for (const file of files) {
      const text = readFileSync(new URL(`./${file}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(text, file).not.toMatch(/\beval\s*\(|\bnew\s+Function\b|\bFunction\s*\(/);
    }
  });
});
