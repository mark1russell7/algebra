/**
 * The coeval kinds of the expression documents, the machine of their verbs, and one compile function for each verb of an
 * evaluator. The verbs are `summary`, `float`, `tape`, `interval`, `static`, `ball`, `exact` and `bigfloat`.
 * A new evaluator adds its own verb to these kinds with `addVerb`. The documents do not change.
 *
 * @packageDocumentation
 */
import { fail, makeContext, ok, prepare } from "@mark1russell7/coeval";
import type { Machine, Result, World } from "@mark1russell7/coeval";
import * as B from "@algebra/bigfloat";
import type { BigFloat } from "@algebra/bigfloat";
import { ballNode, ballNum, ballVar } from "./ball.ts";
import type { Ball, BallCell, BallInput } from "./ball.ts";
import { bigfloatNode, bigfloatNum, bigfloatVar, MAX_PRECISION, orNoClaim } from "./bigfloat-evaluator.ts";
import type { BigEnclosure, BigfloatCell, BigInput, BigInterval } from "./bigfloat-evaluator.ts";
import { exactNode, exactNum, exactVar } from "./exact.ts";
import type { ExactCell, ExactResult } from "./exact.ts";
import { floatNode, floatNum, floatVar } from "./float.ts";
import type { FloatCell, FloatResult } from "./float.ts";
import { WHOLE } from "@mark1russell7/interval";
import type { Interval } from "@mark1russell7/interval";
import { areEnds, intervalNode, intervalNum, intervalVar, NO_CLAIM } from "./interval-evaluator.ts";
import type { Enclosure, IntervalCell, IntervalInput } from "./interval-evaluator.ts";
import type { Document } from "./schema.ts";
import { KINDS, SHAPES } from "./shapes.ts";
import { staticNode, staticNum, staticVar } from "./static-bound.ts";
import type { StaticBound, StaticCell } from "./static-bound.ts";
import { combine, numSummary, varSummary } from "./summary.ts";
import type { KindName, NodeData, Summary } from "./summary.ts";
import { survey } from "./survey.ts";
import type { Survey } from "./survey.ts";
import { plainOf, flatten, tapeNode, tapeNum, tapeOf, tapeVar } from "./tape.ts";
import type { Tape, TapeTree } from "./tape.ts";
import { withVerb } from "./verb.ts";
import type { NodeRules } from "./verb.ts";

/** The verb that gives the summary of a node. */
export const SUMMARY = "summary";
/** The verb that compiles a node into float code with a bound of its error (roadmap item A3). */
export const FLOAT = "float";
/** The verb that compiles a node into code that gives an outward interval of its value (roadmap item A4). */
export const INTERVAL = "interval";
/** The verb that compiles a node into code that gives one enclosure and one error bound for a box (A3 and A4). */
export const STATIC = "static";
/** The verb that compiles a node into code that gives a midpoint and a radius of its value (roadmap item A4). */
export const BALL = "ball";
/** The verb that compiles a node into code that gives its exact rational value (roadmap item A6). */
export const EXACT = "exact";
/** The verb that gives a tree for the flat tape of float instructions, with the rules of `float`. */
export const TAPE = "tape";
/** The verb that compiles a node into code that gives an outward `BigFloat` interval at a precision (roadmap item A7). */
export const BIGFLOAT = "bigfloat";

type Bounds = readonly [number, number];

/**
 * This function reads the bounds of a variable from a record. A name that is not an own key has no bounds, so a name as
 * `constructor` does not read the prototype of the record.
 */
function boundsIn(names: Readonly<Record<string, unknown>>, name: string): Result<Bounds | undefined> {
  const given = Object.hasOwn(names, name) ? names[name] : undefined;
  if (given === undefined) return ok(undefined);
  const [low, high] = Array.isArray(given) && given.length === 2 ? (given as unknown[]) : [];
  if (typeof low === "number" && typeof high === "number" && areEnds(low, high)) return ok([low, high]);
  const text = Array.isArray(given) ? `[${given.map(String).join(", ")}]` : typeof given;
  return fail("#VALUE!", `The bounds of the variable ${name} are not an interval: ${text}.`);
}

/** The rules of the verb `summary`. A variable reads its bounds from the context. */
const SUMMARY_RULES: NodeRules<Summary> = {
  num: numSummary,
  variable(name, names) {
    const bounds = boundsIn(names, name);
    return bounds.ok ? ok(varSummary(name, bounds.value)) : bounds;
  },
  node: combine,
};

/** The rules of a compiled verb: a literal, a variable at a position, and a node from the cells of its parts. */
interface CompiledRules<C> {
  num(value: number): C;
  variable(index: number): C;
  node(kind: KindName, parts: readonly C[], data: NodeData): C;
}

/** This function gives the rules of a compiled verb. A variable reads its position from the context. */
function positioned<C>(rules: CompiledRules<C>): NodeRules<C> {
  return {
    num: rules.num,
    variable(name, names) {
      const index = Object.hasOwn(names, name) ? names[name] : undefined;
      return typeof index === "number" ? ok(rules.variable(index)) : fail("#NAME?", `The variable ${name} has no position.`);
    },
    node: rules.node,
  };
}

/** The kinds with no verb. Each part of the machine comes from `withVerb`. */
const BARE: Machine = {
  world: { kinds: Object.fromEntries(KINDS.map((k) => [k, { verbs: {}, parts: SHAPES[k], pure: true, verbEffects: {} }])), defaults: {} },
  evaluators: {},
};

/** The function that adds one verb of this package. */
type AddOwnVerb = (machine: Machine) => Machine;
const own = <T>(verb: string, rules: NodeRules<T>): AddOwnVerb => (machine) => withVerb(machine, verb, rules);

/** The machine of the eight verbs of this package for the expression kinds. Use `addVerb` to add one more. */
export const expressionMachine: Machine = [
  own(SUMMARY, SUMMARY_RULES),
  own(FLOAT, positioned<FloatCell>({ num: floatNum, variable: floatVar, node: floatNode })),
  own(TAPE, positioned<TapeTree>({ num: tapeNum, variable: tapeVar, node: tapeNode })),
  own(INTERVAL, positioned<IntervalCell>({ num: intervalNum, variable: intervalVar, node: intervalNode })),
  own(STATIC, positioned<StaticCell>({ num: staticNum, variable: staticVar, node: staticNode })),
  own(BALL, positioned<BallCell>({ num: ballNum, variable: ballVar, node: ballNode })),
  own(EXACT, positioned<ExactCell>({ num: exactNum, variable: exactVar, node: exactNode })),
  own(BIGFLOAT, positioned<BigfloatCell>({ num: bigfloatNum, variable: bigfloatVar, node: bigfloatNode })),
].reduce((machine, add) => add(machine), BARE);

/** The world of the expression kinds, with the eight verbs. */
export const expressionWorld: World = expressionMachine.world;

/** The options of `summarize`. */
export interface SummarizeOptions {
  /**
   * The bounds of each variable. A variable without bounds has the whole line. Bounds that are not an interval give the
   * error `#VALUE!`. An interval has `low <= high`, a low bound below `Infinity` and a high bound above `-Infinity`.
   */
  readonly bounds?: Readonly<Record<string, Interval & readonly [number, number]>>;
}

/**
 * This function gives the summary of a document with the verb `summary` of coeval.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The bounds of the variables.
 * @returns The summary, or an error: the error of coeval, or `#VALUE!` for bounds that are not an interval.
 */
export function summarize(doc: Document, options: SummarizeOptions = {}): Result<Summary> {
  // No fold: a `var` reads the bounds from the context of each evaluation, so a part must not freeze at compile time.
  const plan = prepare(expressionMachine, doc, { verb: SUMMARY, fold: false });
  return plan.evaluate(makeContext(options.bounds ?? {})) as Result<Summary>;
}

/** The options of each compile function. */
export interface CompileOptions {
  /**
   * The order of the values of a call. The default is the free variables, sorted. The list must have each free variable. It
   * can have more names, and it must not have a name two times.
   */
  readonly variables?: readonly string[];
}

/** The form of a compiled document: a tree of closures, or a flat tape of instructions. */
export type FloatEngine = "closures" | "tape";

/**
 * The largest count of nodes for which `compileFloat` uses the closures. The runs 41912567142 and 41912596070 gave this
 * value. In those runs, the closures win at 7 nodes or fewer, and the tape wins at 15 nodes or more. The sizes between
 * are a tie.
 */
export const TAPE_ABOVE = 10;

/**
 * This function gives the count of the nodes of a document, from the cost of its summary.
 *
 * @param summary - The summary of the document.
 * @returns The count of the nodes, the root included.
 */
export function nodesOf(summary: Summary): number {
  return Object.values(summary.cost).reduce((a, b) => a + b, 0);
}

/** A compiled document: the order of its variables and the function of their values. */
export interface FloatFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  /** The form of the compiled document. The value and the bound do not depend on the form. */
  readonly engine: FloatEngine;
  /**
   * This function gives the float value and the bound of its error at one point. It uses only the result of the
   * compilation. It has no `eval`, and it does not use coeval.
   *
   * A call throws a `RangeError` when it has fewer values than `variables`, or a hole for a variable of the document. A
   * call can have more values, and the function ignores them. Each compiled document has this rule.
   *
   * @param values - The value of each variable, in the order of `variables`.
   * @returns The value and the bound of its error.
   */
  evaluate(values: ArrayLike<number>): FloatResult;
}

/** A document compiled with one verb: the cell of the root, and the checks of the values of a call. */
interface Made<C> {
  readonly variables: readonly string[];
  readonly root: C;
  /** This function refuses a call with fewer values than variables. More values are legal, and the call ignores them. */
  readonly count: (values: ArrayLike<unknown>) => void;
  /** This function refuses a call with a hole: a variable that the document reads, with the value `undefined`. */
  readonly holes: (values: ArrayLike<unknown>) => void;
  /** The two checks. An evaluator that gives `Infinity` for a hole uses `holes` only then, which costs no time. */
  readonly check: (values: ArrayLike<unknown>) => void;
}

/** The order of the variables of a compiled document. */
interface Compiled {
  readonly variables: readonly string[];
}

/** The fields of a compiled document that come from the cell of its root. */
type Frame<F extends Compiled> = Omit<F, "variables">;

/**
 * This function is the frame of each compile function. It compiles a document one time with a compiled verb of coeval.
 * It gives the order of the variables, and the functions that `build` makes from the cell of the root.
 *
 * @param verb - The verb.
 * @param doc - The document.
 * @param options - The order of the variables.
 * @param build - The function that makes the compiled document from the cell of the root.
 * @param known - The survey of the document. The default is a new walk.
 * @returns The compiled document, or an error.
 */
function compiled<C, F extends Compiled>(verb: string, doc: Document, options: CompileOptions, build: (made: Made<C>) => Frame<F>, known: Survey = survey(doc)): Result<Frame<F> & Compiled> {
  const { free } = known;
  const variables = [...(options.variables ?? free)];
  const names = new Set(variables);
  if (names.size !== variables.length) {
    const twice = variables.filter((name, i) => variables.indexOf(name) !== i);
    return fail("#NAME?", `The variables have more than one position: ${[...new Set(twice)].join(", ")}.`);
  }
  const missing = free.filter((name) => !names.has(name));
  if (missing.length > 0) return fail("#NAME?", `The variables have no position: ${missing.join(", ")}.`);
  const positions = Object.fromEntries(variables.map((name, i) => [name, i]));
  const plan = prepare(expressionMachine, doc, { verb, fold: false });
  const made = plan.evaluate(makeContext(positions));
  if (!made.ok) return made;
  const reads = free.map((name) => positions[name] as number);
  const count = (values: ArrayLike<unknown>): void => {
    if (values.length < variables.length) throw new RangeError(`The call needs ${variables.length} values, not ${values.length}.`);
  };
  const holes = (values: ArrayLike<unknown>): void => {
    for (const i of reads) if (values[i] === undefined) throw new RangeError(`The variable ${variables[i]} has no value.`);
  };
  const check = (values: ArrayLike<unknown>): void => {
    count(values);
    holes(values);
  };
  return ok({ variables, ...build({ variables, root: made.value as C, count, holes, check }) });
}

/**
 * This function compiles a document one time for float evaluation. Each call gives a value and a bound of its error. A
 * result is not a value alone at any time. A document with more than `TAPE_ABOVE` nodes gets the tape, and a smaller
 * document gets the closures. The two forms give the same value and the same bound.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileFloat(doc: Document, options: CompileOptions = {}): Result<FloatFunction> {
  const known = survey(doc);
  return known.nodes > TAPE_ABOVE ? tapeFunction(doc, options, known) : closureFunction(doc, options, known);
}

/**
 * This function compiles a document one time with the verb `float` of coeval. The result is a tree of closures, one
 * closure for each node. It gives the value and the bound of `compileFloat`.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileClosures(doc: Document, options: CompileOptions = {}): Result<FloatFunction> {
  return closureFunction(doc, options);
}

/** This function gives the closures of a document. */
function closureFunction(doc: Document, options: CompileOptions, known?: Survey): Result<FloatFunction> {
  return compiled<FloatCell, FloatFunction>(FLOAT, doc, options, ({ root, count, holes }) => {
    const run = root.run;
    return {
      engine: "closures",
      evaluate(values) {
        count(values);
        const value = run(values);
        const error = root.error;
        if (error === Infinity) holes(values);
        return { value, error };
      },
    };
  }, known);
}

/** The options of `compileTape`. */
export interface CompileTapeOptions extends CompileOptions {
  /**
   * The bound of the error of each result. The default is `true`. With `false`, the compiled function is a
   * `PlainFunction`: it gives only the value, and it does no work for a bound.
   */
  readonly bounds?: boolean;
}

/**
 * A document compiled with the bound off. A result is a float value that states no error. For a claim about the error of one
 * point, use `compileTape` with the bound on. For a box of points, use `staticBound` one time.
 */
export interface PlainFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  readonly engine: "tape";
  /** The mark of a function with no bound. */
  readonly bounds: false;
  /**
   * This function gives the float value at one point. It is the value of `compileFloat`.
   *
   * @param values - The value of each variable, in the order of `variables`.
   * @returns The value, with no bound of its error.
   */
  evaluate(values: ArrayLike<number>): number;
  /**
   * This function gives the float value at many points. It operates one instruction over a block of points before the next
   * instruction, so it is the form for a list of records.
   *
   * @param columns - One column for each variable, in the order of `variables`. A column has the values of its variable.
   * @param out - The array of the results. Its length is the count of the points.
   * @returns The array `out`.
   */
  evaluateColumns(columns: readonly Float64Array[], out: Float64Array): Float64Array;
}

/**
 * This function compiles a document one time into a flat tape of float instructions, with the verb `tape` of coeval.
 * One loop operates the tape. Each call gives the value and the bound of `compileFloat`, with no closure for a node.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables, and the option that sets the bound off.
 * @returns The compiled function, or the error of coeval.
 */
export function compileTape(doc: Document, options?: CompileTapeOptions & { readonly bounds?: true }): Result<FloatFunction>;
export function compileTape(doc: Document, options: CompileTapeOptions & { readonly bounds: false }): Result<PlainFunction>;
export function compileTape(doc: Document, options: CompileTapeOptions = {}): Result<FloatFunction> | Result<PlainFunction> {
  return options.bounds === false ? plainFunction(doc, options) : tapeFunction(doc, options);
}

/** This function gives the tape of a document with the bound off. */
function plainFunction(doc: Document, options: CompileOptions): Result<PlainFunction> {
  return compiled<TapeTree, PlainFunction>(TAPE, doc, options, ({ variables, root, count, holes, check }) => {
    const { one, hides, columns: over } = plainOf(root);
    return {
      engine: "tape",
      bounds: false,
      evaluate(values) {
        count(values);
        const value = one(values);
        // a hole is NaN, and NaN goes to the root. Only a comparison makes 0 of it, and only the power zero hides it
        if (hides || value === 0 || Number.isNaN(value)) holes(values);
        return value;
      },
      evaluateColumns(columns, out) {
        check(columns);
        for (const [i, name] of variables.entries()) {
          const length = columns[i]?.length ?? out.length;
          if (length < out.length) throw new RangeError(`The column of ${name} has ${length} values, and the call needs ${out.length}.`);
        }
        over(columns, out);
        return out;
      },
    };
  });
}

/** The tape of a document as data, with the order of its variables. */
export interface TapeProgram {
  /** The names of the variables, in the order of the inputs of the tape. */
  readonly variables: readonly string[];
  readonly tape: Tape;
}

/**
 * This function gives the tape of a document as data, with no evaluator. `compileTape` operates the same tape. A bench
 * uses this function to time another loop over the same code.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The tape, or the error of coeval.
 */
export function tapeProgram(doc: Document, options: CompileOptions = {}): Result<TapeProgram> {
  return compiled<TapeTree, TapeProgram>(TAPE, doc, options, ({ root }) => ({ tape: flatten(root) }));
}

/** This function gives the tape of a document. */
function tapeFunction(doc: Document, options: CompileOptions, known?: Survey): Result<FloatFunction> {
  return compiled<TapeTree, FloatFunction>(TAPE, doc, options, ({ root, count, holes }) => {
    const run = tapeOf(root);
    return {
      engine: "tape",
      evaluate(values) {
        count(values);
        const result = run(values);
        if (result.error === Infinity) holes(values);
        return result;
      },
    };
  }, known);
}

/** A document compiled with the verb `interval`. */
export interface IntervalFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  /**
   * This function gives an interval that contains the exact value at each point of the inputs. It uses only the
   * closures of the compilation.
   *
   * @param values - The value of each variable, a number or an interval, in the order of `variables`.
   * @returns An interval, `null` when no point gives a real value, or `"no claim"`.
   */
  evaluate(values: ArrayLike<IntervalInput>): Enclosure;
}

/**
 * This function compiles a document one time with the verb `interval` of coeval. Each operation rounds outward with
 * the operations of `interval`. A divisor that holds zero gives no claim. An even root of a value that can be
 * negative and a variable that is not finite do too.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileInterval(doc: Document, options: CompileOptions = {}): Result<IntervalFunction> {
  return compiled<IntervalCell, IntervalFunction>(INTERVAL, doc, options, ({ root, check }) => ({
    evaluate(values) {
      check(values);
      return root.run(values);
    },
  }));
}

/** A document compiled with the verb `static`. */
export interface StaticFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  /**
   * This function gives one enclosure and one error bound for all points of a box. It makes one walk over the closures
   * of the compilation, and it uses no point.
   *
   * @param box - The value of each variable, a number or an interval, in the order of `variables`.
   * @returns The enclosure of the exact value and the bound of the float error.
   */
  evaluate(box: ArrayLike<IntervalInput>): StaticBound;
}

/**
 * This function compiles a document one time with the verb `static` of coeval. The summary of a document holds no box,
 * so each call of the result takes the box from the caller.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileStatic(doc: Document, options: CompileOptions = {}): Result<StaticFunction> {
  return compiled<StaticCell, StaticFunction>(STATIC, doc, options, ({ root, check }) => ({
    evaluate(values) {
      check(values);
      return root.run(values);
    },
  }));
}

/**
 * This function gives the static bound of a document over named bounds, in the shape of the option of `summarize`. A
 * variable without bounds has the whole line, so its error makes no claim where a finite size is necessary.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The bounds of the variables.
 * @returns The enclosure of the exact value and the bound of the float error, or an error. The error is the error of
 *   coeval, or `#VALUE!` for bounds that are not an interval.
 */
export function staticBound(doc: Document, options: SummarizeOptions = {}): Result<StaticBound> {
  const made = compileStatic(doc);
  if (!made.ok) return made;
  const box: Bounds[] = [];
  for (const name of made.value.variables) {
    const bounds = boundsIn(options.bounds ?? {}, name);
    if (!bounds.ok) return bounds;
    box.push(bounds.value ?? (WHOLE as Bounds));
  }
  return ok(made.value.evaluate(box));
}

/** A document compiled with the verb `ball`. */
export interface BallFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  /**
   * This function gives a ball that contains the exact value at each point of the input balls. It uses only the
   * closures of the compilation.
   *
   * @param values - The value of each variable, a number or a ball, in the order of `variables`.
   * @returns The midpoint and the radius. A radius of `Infinity` makes no claim.
   */
  evaluate(values: ArrayLike<BallInput>): Ball;
}

/**
 * This function compiles a document one time with the verb `ball` of coeval. The midpoint is the float value of the
 * verb `float`, and the radius rounds upward. A radius of `Infinity` makes no claim.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileBall(doc: Document, options: CompileOptions = {}): Result<BallFunction> {
  return compiled<BallCell, BallFunction>(BALL, doc, options, ({ root, count, holes }) => {
    const run = root.run;
    return {
      evaluate(values) {
        count(values);
        const mid = run(values);
        const rad = root.rad;
        if (rad === Infinity) holes(values);
        return { mid, rad };
      },
    };
  });
}

/** A document compiled with the verb `exact`. */
export interface ExactFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  /**
   * This function gives the exact value at one point. It uses only the closures of the compilation.
   *
   * @param values - The value of each variable, in the order of `variables`.
   * @returns A rational with no error, `null` when the point gives no real value, or `"no claim"`.
   */
  evaluate(values: ArrayLike<number>): ExactResult;
}

/**
 * This function compiles a document one time with the verb `exact` of coeval. Each call gives the exact rational value.
 * It costs more than the float verbs, because each operation is on `bigint`.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileExact(doc: Document, options: CompileOptions = {}): Result<ExactFunction> {
  return compiled<ExactCell, ExactFunction>(EXACT, doc, options, ({ root, check }) => ({
    evaluate(values) {
      check(values);
      return root.run(values);
    },
  }));
}

/** A claim of the verb `bigfloat`: an interval that contains the exact value, and the bound of its error. */
export interface BigfloatClaim extends BigInterval {
  /** The width `high - low`, rounded up: the bound of `|v - exact|` for each `v` in the interval. */
  readonly error: BigFloat;
}

/** The result of a call of the verb `bigfloat`: a claim, `null` for no real value, or `"no claim"`. */
export type BigfloatResult = BigfloatClaim | Exclude<BigEnclosure, BigInterval>;

/** A document compiled with the verb `bigfloat`. */
export interface BigfloatFunction {
  /** The names of the variables, in the order of the values of `evaluate`. */
  readonly variables: readonly string[];
  /**
   * This function gives an interval that contains the exact value at one point, and the bound of its error. It uses only
   * the closures of the compilation.
   *
   * @param values - The value of each variable, in the order of `variables`. A value is a double, a `BigFloat` or a
   * `Rational`.
   * @param precision - The precision of each operation in bits, a whole number from 1 to `MAX_PRECISION`.
   * @returns A claim, `null` when the point gives no real value, or `"no claim"`.
   * @throws RangeError when the precision is not a whole number from 1 to `MAX_PRECISION`.
   */
  evaluate(values: ArrayLike<BigInput>, precision: number): BigfloatResult;
}

/**
 * This function compiles a document one time with the verb `bigfloat` of coeval. Each call selects its precision, so a
 * caller can repeat a call at a higher precision with no new compilation. Each operation rounds correctly and outward.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order of the variables.
 * @returns The compiled function, or the error of coeval.
 */
export function compileBigfloat(doc: Document, options: CompileOptions = {}): Result<BigfloatFunction> {
  return compiled<BigfloatCell, BigfloatFunction>(BIGFLOAT, doc, options, ({ root, check }) => ({
    evaluate(values, precision) {
      check(values);
      // this call refuses a bad precision also for a document that has no operation
      B.zero(precision);
      if (precision > MAX_PRECISION) throw new RangeError(`The precision ${precision} is above the limit ${MAX_PRECISION}.`);
      const r = root.run(values, precision);
      if (r === null || r === NO_CLAIM) return r;
      // the width can have an exponent out of range when the two ends do not
      return orNoClaim(() => ({ low: r.low, high: r.high, error: B.sub(r.high, r.low, { precision, rounding: "up" }) }));
    },
  }));
}
