/**
 * The printer of a tape. `emitTape` gives the JavaScript statements of a document, for a compiler that prints modules.
 * The statements are the instructions of `compileTape`, in the same order, so they give the same value and the same
 * bound. Equal parts of the document give one statement. This module has no `eval` and no `new Function`.
 *
 * With the bound off, the statements use only `Math`. With the bound on, they call the functions of `BOUND_RULES`, which
 * the entry `/bounds` of this package exports. Thus the rules of the bounds have one home.
 *
 * @packageDocumentation
 */
import { ok } from "@mark1russell7/coeval";
import type { Result } from "@mark1russell7/coeval";
import { tapeProgram } from "./kinds.ts";
import type { CompileFloatOptions } from "./kinds.ts";
import type { Document } from "./schema.ts";
import { type Tape, TAPE_OPS } from "./tape.ts";

/** The name of a function that gives a bound of an error. The entry `/bounds` exports each of them. */
export type BoundRule = "close" | "mulError" | "divError" | "sqrtError" | "rootError" | "comparisonError";

/** The names of the functions that the statements can call with the bound on, in a fixed order. */
export const BOUND_RULES: readonly BoundRule[] = ["close", "mulError", "divError", "sqrtError", "rootError", "comparisonError"];

/** The options of `emitTape`. The code of `read` and `notFinite` goes into the statements with no change. */
export interface EmitOptions extends CompileFloatOptions {
  /** The bound of the error of the result. The default is `true`. With `false`, the code does no work for a bound. */
  readonly bounds?: boolean;
  /**
   * This function gives the expression that reads a variable. The code reads each variable one time. The default reads the
   * array `v` at the position of the variable.
   */
  readonly read?: (name: string, position: number) => string;
  /** The start of each local name. The default is `t`. */
  readonly prefix?: string;
  /**
   * The statement that the code starts when the result of an operation is not a finite number, for example `return ERROR;`.
   * The default has no check. The code does not examine the value of a variable.
   */
  readonly notFinite?: string;
}

/** The code of a document with the bound off. */
export interface EmittedValue {
  /** The names of the variables, in the order of their positions. */
  readonly variables: readonly string[];
  /** The mark of code with no bound. */
  readonly bounds: false;
  /** The statements, in the order of their work. Each local name is a `const`. */
  readonly statements: readonly string[];
  /** The expression of the value, after the statements. A comparison gives `1` for true and `0` for false. */
  readonly value: string;
}

/** The code of a document with the bound on. */
export interface EmittedBound extends Omit<EmittedValue, "bounds"> {
  readonly bounds: true;
  /** The expression of the bound of the error, after the statements. The value `Infinity` makes no claim. */
  readonly error: string;
  /** The functions of the entry `/bounds` that the statements call. The module of the caller must have these names. */
  readonly rules: readonly BoundRule[];
}

const { ADD, SUB, MUL, DIV, NEG, LEAST, MOST, ONE, SQRT, ROOT, LT, LE, EQ, WIDTH } = TAPE_OPS;

/** One instruction of a tape. */
interface Step {
  readonly op: number;
  readonly target: number;
  readonly a: number;
  readonly b: number;
}

/** The operations whose result is a finite number for each operand. */
const ALWAYS_FINITE: readonly number[] = [ONE, LT, LE, EQ];

function stepsOf({ code }: Tape): Step[] {
  return Array.from({ length: code.length / WIDTH }, (_, i) => {
    const [op, target, a, b] = code.subarray(i * WIDTH, (i + 1) * WIDTH) as unknown as [number, number, number, number];
    return { op, target, a, b };
  });
}

/**
 * This function gives the operands that an operation keeps: when one of them is not finite, the result is not finite. A
 * sum, a difference, a product, a negation and a root do this, and a quotient does it for its first operand. For example,
 * `0 * Infinity` and `Infinity - Infinity` are `NaN`. A quotient does not keep its divisor, because `1 / Infinity` is 0.
 */
function kept({ op, a, b }: Step): readonly number[] {
  if (op === ADD || op === SUB || op === MUL) return [a, b];
  return op === DIV || op === NEG || op === SQRT || op === ROOT ? [a] : [];
}

/**
 * This function gives the registers that need a check, so that the code finds each operation with a result that is not
 * finite. When a later operation keeps the value, the check of the later one finds it.
 *
 * The smallest or the largest of two values is one of them. So it needs a check only when it reads a variable: the code
 * finds each other operand at its own operation.
 */
function checked(steps: readonly Step[], loads: ReadonlySet<number>): ReadonlySet<number> {
  const later = new Set(steps.flatMap(kept));
  const needs = ({ op, target, a, b }: Step): boolean => {
    if (ALWAYS_FINITE.includes(op) || later.has(target)) return false;
    return (op !== LEAST && op !== MOST) || loads.has(a) || loads.has(b);
  };
  return new Set(steps.filter(needs).map((s) => s.target));
}

/** This function gives the source of a float. The text gives back the same float, also `-0`. */
function literal(value: number): string {
  return Object.is(value, -0) ? "(-0)" : value < 0 ? `(${value})` : String(value);
}

/** This function gives the expression of a root, with the sign rule of `floatRoot`. */
function rootOf(r: string, k: number): string {
  const f = (m: string): string => (k === 3 ? `Math.cbrt(${m})` : `Math.pow(${m}, ${1 / k})`);
  return k % 2 === 1 ? `${r} < 0 ? -${f(`-${r}`)} : ${f(r)}` : f(r);
}

const INFIX: Readonly<Record<number, string>> = { [ADD]: "+", [SUB]: "-", [MUL]: "*", [DIV]: "/", [LT]: "<", [LE]: "<=", [EQ]: "===" };
const COMPARISON: Readonly<Record<number, string>> = { [LT]: "lt", [LE]: "le", [EQ]: "eq" };

/** This function gives the expression of the value of an instruction. */
function valueOf({ op, b: k }: Step, a: string, b: string): string {
  switch (op) {
    case NEG:
      return `-${a}`;
    case LEAST:
      return `Math.min(${a}, ${b})`;
    case MOST:
      return `Math.max(${a}, ${b})`;
    case ONE:
      return "1";
    case SQRT:
      return `Math.sqrt(${a})`;
    case ROOT:
      return rootOf(a, k);
    case LT:
    case LE:
    case EQ:
      return `${a} ${INFIX[op]} ${b} ? 1 : 0`;
    default:
      return `${a} ${INFIX[op]} ${b}`;
  }
}

/** A register in the code: the expressions of its value and of its bound. */
interface Name {
  readonly v: string;
  readonly e: string;
}

/** This function gives the expression of the bound of an instruction. `rule` gives a call, and it records the name. */
function boundOf({ op, b: k }: Step, v: string, a: Name, b: Name, rule: (name: BoundRule, ...args: readonly string[]) => string): string {
  switch (op) {
    case ADD:
    case SUB:
      return rule("close", v, `${a.e} + ${b.e}`);
    case MUL:
      return rule("mulError", v, a.v, a.e, b.v, b.e);
    case DIV:
      return rule("divError", v, a.e, b.v, b.e);
    case NEG:
      return a.e;
    case LEAST:
    case MOST:
      return `Math.max(${a.e}, ${b.e})`;
    case ONE:
      return `${a.e} < Infinity ? 0 : Infinity`;
    case SQRT:
      return rule("sqrtError", v, a.v, a.e);
    case ROOT:
      return rule("rootError", v, a.v, a.e, String(k));
    default:
      return rule("comparisonError", JSON.stringify(COMPARISON[op]), a.v, a.e, b.v, b.e);
  }
}

/** A name that the prefix can start. Each local name adds digits and the letter `e`. */
const PREFIX = /^[A-Za-z_$][\w$]*$/u;

/**
 * This function prints the tape of a document as JavaScript statements. The statements give the value and the bound of
 * `compileTape` at each point. A caller puts them in a function of its own.
 *
 * With `notFinite`, the code finds each operation whose result is not a finite number. It examines only the last operation
 * that keeps such a value, so most formulas have one check.
 *
 * @param doc - The document. Use `documentSchema` to check a document from outside.
 * @param options - The order and the source of the variables, and the options of the code.
 * @returns The statements with the expression of the result, or the error of coeval. A prefix that is not an identifier
 * throws a `RangeError`.
 */
export function emitTape(doc: Document, options?: EmitOptions & { readonly bounds?: true }): Result<EmittedBound>;
export function emitTape(doc: Document, options: EmitOptions & { readonly bounds: false }): Result<EmittedValue>;
export function emitTape(doc: Document, options: EmitOptions = {}): Result<EmittedBound> | Result<EmittedValue> {
  const { bounds = true, read = (_name: string, position: number): string => `v[${position}]`, prefix = "t", notFinite } = options;
  if (!PREFIX.test(prefix)) throw new RangeError(`The prefix ${JSON.stringify(prefix)} is not an identifier.`);
  const program = tapeProgram(doc, options);
  if (!program.ok) return program;
  const { variables, tape } = program.value;
  const steps = stepsOf(tape);
  const statements: string[] = [];
  const used = new Set<BoundRule>();
  const rule = (name: BoundRule, ...args: readonly string[]): string => {
    used.add(name);
    return `${name}(${args.join(", ")})`;
  };
  // A register with no load and no instruction is a literal. Its value is exact.
  const names: Name[] = Array.from(tape.values, (value) => ({ v: literal(value), e: "0" }));
  const write = (r: number, value: string, error: (v: string) => string): void => {
    const v = `${prefix}${r}`;
    statements.push(`const ${v} = ${value};`);
    if (bounds) statements.push(`const ${v}e = ${error(v)};`);
    names[r] = { v, e: `${v}e` };
  };
  const loaded = new Set<number>();
  for (let i = 0; i < tape.loads.length; i += 2) {
    const [register, position] = [tape.loads[i] as number, tape.loads[i + 1] as number];
    loaded.add(register);
    write(register, read(variables[position] as string, position), (v) => `${v} - ${v} === 0 ? 0 : Infinity`);
  }
  const checks = notFinite === undefined ? new Set<number>() : checked(steps, loaded);
  for (const step of steps) {
    // The second operand of an operation with one operand is not a register, and the code does not read it.
    const [a, b] = [names[step.a] as Name, names[step.b] as Name];
    write(step.target, valueOf(step, a.v, b?.v ?? ""), (v) => boundOf(step, v, a, b, rule));
    const v = `${prefix}${step.target}`;
    if (checks.has(step.target)) statements.push(`if (${v} - ${v} !== 0) ${notFinite}`);
  }
  const { v: value, e: error } = names[tape.root] as Name;
  if (!bounds) return ok({ variables, bounds: false, statements, value });
  return ok({ variables, bounds: true, statements, value, error, rules: BOUND_RULES.filter((name) => used.has(name)) });
}
