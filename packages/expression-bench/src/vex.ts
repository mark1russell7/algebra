/**
 * The family `vex` of the bench: formulas of Vex, each as a document of `@mark1russell7/expression` and as the module
 * that the compiler of Vex prints. A case operates over an array of records, because a module of Vex does so.
 *
 * Each formula is the scalar part of a program in the public pilots of Vex. The kinds of an expression have no axis, no
 * list and no loop, so the bench cannot translate a full program with an aggregate.
 *
 * @packageDocumentation
 */
import { POINTS } from "@algebra/expression-corpus";
import { type Expression, summarize, TAPE_OPS, tapeProgram } from "@mark1russell7/expression";
import { deriveSeed, random } from "@mark1russell7/rigor-generators";
import { app, type Expr, lit, ref } from "@mark1russell7/vex";
import { emitModule } from "@mark1russell7/vex-compiler/module";
import { NumDomain } from "@mark1russell7/vex-domains";

/** The range of the values of a field. */
type Range = readonly [low: number, high: number];

/** One formula of Vex. */
export interface Formula {
  readonly name: string;
  readonly program: Expr;
  /** The range of each field that is not in `WIDE`. */
  readonly ranges?: Readonly<Record<string, Range>>;
}

/** The range of a field with no range of its own. */
const WIDE: Range = [-100, 100];

const x = (name: string): Expr => ref(name);
const add = (a: Expr, b: Expr): Expr => app("add", a, b);
const sub = (a: Expr, b: Expr): Expr => app("subtract", a, b);
const mul = (a: Expr, b: Expr): Expr => app("multiply", a, b);
const div = (a: Expr, b: Expr): Expr => app("divide", a, b);
const dx = sub(x("ax"), x("bx"));
const dy = sub(x("ay"), x("by"));
const squares = add(mul(dx, dx), mul(dy, dy));
const cross = sub(mul(x("ax"), x("by")), mul(x("ay"), x("bx")));
/** The part of an axis that two boxes share: 0 when they do not touch. */
const shared = (at: string, size: string): Expr =>
  app("max", lit(0), sub(app("min", add(x(`a${at}`), x(`a${size}`)), add(x(`b${at}`), x(`b${size}`))), app("max", x(`a${at}`), x(`b${at}`))));

/** The formulas, from the shapes of the pilots of Vex. The seed of a case selects one, in this order. */
export const FORMULAS: readonly Formula[] = [
  { name: "the amount due of an invoice line", program: mul(mul(x("qty"), x("price")), sub(lit(1), x("discount"))), ranges: { qty: [1, 50], price: [0, 100], discount: [0, 1] } },
  { name: "the closing balance of a loan month", program: sub(sub(add(x("opening"), mul(x("opening"), x("rate"))), x("payment")), x("extra")), ranges: { opening: [1000, 1e6], rate: [0, 0.02], payment: [0, 5000], extra: [0, 500] } },
  { name: "one step of heat at a cell", program: add(x("t"), mul(add(add(add(sub(x("n"), x("t")), sub(x("w"), x("t"))), sub(x("e"), x("t"))), sub(x("s"), x("t"))), lit(0.2))) },
  { name: "the push between two nodes", program: mul(dx, div(x("repel"), add(squares, lit(1)))), ranges: { repel: [1, 100] } },
  { name: "the distance of two points", program: app("sqrt", squares) },
  { name: "the cross product of an edge", program: cross },
  { name: "the part of an edge in a centroid", program: div(mul(add(x("ax"), x("bx")), cross), mul(lit(6), x("area"))), ranges: { area: [1, 1e4] } },
  { name: "the area that two boxes share", program: mul(shared("x", "w"), shared("y", "h")), ranges: { aw: [1, 100], ah: [1, 100], bw: [1, 100], bh: [1, 100] } },
];

/** The operations of `NumDomain` that have the same float operation in the verb `float`. */
const KINDS = { add: "add", subtract: "sub", multiply: "mul", divide: "div", min: "min", max: "max" } as const;

/**
 * This function gives the document of a scalar program of Vex. The two do the same float operations in the same order,
 * so they give the same value where each result is finite.
 *
 * @param e - The program. It has only numbers, fields of its record and the operations of `KINDS`, `negate` and `sqrt`.
 * @returns The document. A program with another part throws a `RangeError` that names the part.
 */
export function documentOf(e: Expr): Expression {
  if (e.tag === "lit" && typeof e.value === "number") return { type: "num", value: e.value };
  if (e.tag === "ref" && e.at === undefined && e.path.length === 1) return { type: "var", value: e.path[0] as string };
  if (e.tag === "app") {
    const [a, b, ...more] = e.args.map(documentOf);
    if (a !== undefined && b === undefined && e.op === "negate") return { type: "neg", value: a };
    if (a !== undefined && b === undefined && e.op === "sqrt") return { type: "root", value: { radicand: a, index: 2 } };
    if (a !== undefined && b !== undefined && more.length === 0 && Object.hasOwn(KINDS, e.op)) return { type: KINDS[e.op as keyof typeof KINDS], value: [a, b] };
    throw new RangeError(`The kinds of an expression have no operation ${e.op} of ${e.args.length} arguments.`);
  }
  throw new RangeError(`The kinds of an expression have no part of the tag ${e.tag}.`);
}

/** One case of the family `vex`: a document with its points, and its program of Vex. */
export interface VexCase {
  /** The name `vex/s<seed>`. */
  readonly name: string;
  readonly family: "vex";
  readonly seed: number;
  readonly program: Expr;
  readonly document: Expression;
  /** The fields that the formula reads, sorted. */
  readonly variables: readonly string[];
  /** The values of the fields of each record, in the order of `variables`. */
  readonly points: readonly (readonly number[])[];
}

/**
 * This function gives one case of the family `vex`. The seed selects the formula in turn, and it gives the records.
 *
 * @param seed - The seed, a whole number of 1 or more.
 * @returns The case.
 */
export function vexCase(seed: number): VexCase {
  if (!Number.isSafeInteger(seed) || seed < 1) throw new RangeError(`The seed of a case of vex is a whole number of 1 or more, not ${seed}.`);
  const { program, ranges = {} } = FORMULAS[(seed - 1) % FORMULAS.length] as Formula;
  const document = documentOf(program);
  const summary = summarize(document);
  if (!summary.ok) throw new RangeError(`The formula of the seed ${seed} has no summary: ${summary.error.reason}`);
  const variables = [...summary.value.free];
  const rnd = random(deriveSeed(seed, "vex"));
  const points = Array.from({ length: POINTS }, () => variables.map((name) => rnd.range(...(ranges[name] ?? WIDE))));
  return { name: `vex/s${seed}`, family: "vex", seed, program, document, variables, points };
}

/** A record of a case: one number for each field. */
export type NumberRecord = Readonly<Record<string, number>>;

/** The result of an arm for one record: the value, or the value with its bound. */
export type RecordResult = number | { readonly value: number; readonly error: number };

/** An arm over records. It gives one result for each record. */
export type OverRecords = (records: readonly NumberRecord[]) => readonly RecordResult[];

/** This function gives the records of a case. */
export function recordsOf(c: VexCase): NumberRecord[] {
  return c.points.map((p) => Object.fromEntries(c.variables.map((name, i) => [name, p[i] as number])));
}

/**
 * This function gives the module that the compiler of Vex prints for a case. The module exports `run(records, vars)`.
 *
 * @param c - The case.
 * @returns The source of the module, as Vex prints it.
 */
export function vexModule(c: VexCase): string {
  const made = emitModule(c.program, { domains: [NumDomain], schema: { fields: Object.fromEntries(c.variables.map((name) => [name, "number"])) }, name: "run" });
  if (!made.ok) throw new Error(`Vex prints no module for ${c.name}: ${made.reason}`);
  return made.source;
}

/**
 * This function gives an arm over records from a function of the values of the variables. The arm examines that each
 * field is a number, as a module of Vex does. The results keep the bound, so the engine cannot remove its work.
 *
 * @param evaluate - The function of the values of the variables.
 * @param variables - The fields, in the order of the values.
 * @returns The arm.
 */
export function overRecords(evaluate: (values: Float64Array) => RecordResult, variables: readonly string[]): OverRecords {
  const values = new Float64Array(variables.length);
  return (records) =>
    records.map((r, k) => {
      for (let i = 0; i < variables.length; i++) {
        const value = r[variables[i] as string];
        if (typeof value !== "number") throw new TypeError(`the record ${k} has a field that is not a number`);
        values[i] = value;
      }
      return evaluate(values);
    });
}

const { VAR, ADD, SUB, MUL, DIV, NEG, LEAST, MOST, ONE, SQRT, WIDTH } = TAPE_OPS;

/**
 * This function gives the tape of a document with the bound off. Its loop does the float operations of `compileTape` over
 * the same code, and it computes no bound. It is only an arm of the bench: a result of the library has a bound.
 *
 * @param doc - The document. A root other than the square root throws a `RangeError`.
 * @returns The function of the values of the variables, in sorted order.
 */
export function plainTape(doc: Expression): (values: Float64Array) => number {
  const made = tapeProgram(doc);
  if (!made.ok) throw new Error(`The document has no tape: ${made.error.reason}`);
  const { code, values: first, root } = made.value.tape;
  const known: readonly number[] = [VAR, ADD, SUB, MUL, DIV, NEG, LEAST, MOST, ONE, SQRT];
  for (let pc = 0; pc < code.length; pc += WIDTH) if (!known.includes(code[pc] as number)) throw new RangeError(`The plain tape has no operation ${code[pc]}.`);
  const val = Float64Array.from(first);
  return (inputs) => {
    for (let pc = 0; pc < code.length; pc += WIDTH) {
      const target = code[pc + 1] as number;
      const a = code[pc + 2] as number;
      const b = code[pc + 3] as number;
      switch (code[pc]) {
        case VAR:
          val[target] = inputs[a] as number;
          break;
        case ADD:
          val[target] = (val[a] as number) + (val[b] as number);
          break;
        case SUB:
          val[target] = (val[a] as number) - (val[b] as number);
          break;
        case MUL:
          val[target] = (val[a] as number) * (val[b] as number);
          break;
        case DIV:
          val[target] = (val[a] as number) / (val[b] as number);
          break;
        case NEG:
          val[target] = -(val[a] as number);
          break;
        case LEAST:
          val[target] = Math.min(val[a] as number, val[b] as number);
          break;
        case MOST:
          val[target] = Math.max(val[a] as number, val[b] as number);
          break;
        case ONE:
          val[target] = 1;
          break;
        case SQRT:
          val[target] = Math.sqrt(val[a] as number);
          break;
      }
    }
    return val[root] as number;
  };
}
