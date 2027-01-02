/**
 * The tape evaluator of the expression kinds. The verb `tape` gives a tree of a document, and `tapeOf` flattens that
 * tree into a list of float instructions. One loop operates the list over two typed arrays: the values and the bounds of
 * the registers. There is one register for each result, and no closure for a node.
 *
 * The operations and their order are those of the verb `float`, and the bound rules are the functions of `float.ts`.
 * Thus a tape gives the value and the bound of `compileClosures` at each point. A list of parts folds from the left, and a
 * power is a list of products by repeated squares, as in `float.ts`.
 *
 * Each different part has one register. A part that occurs again in the tree uses the register of its first occurrence.
 * The same operation on the same registers gives the same value and the same bound. A variable is a load before the loop,
 * not an instruction.
 *
 * `plainOf` operates the same tape with the bound off. It gives only the value, and it computes no bound. Its form over
 * columns operates one instruction over a block of points before the next instruction. Thus a block pays each choice of
 * an operation one time.
 *
 * A compiled tape keeps its registers between calls, so one tape does not do two calls at the same time.
 *
 * @packageDocumentation
 */
import { close, comparisonError, divError, floatRoot, type FloatResult, mulError, rootError, sqrtError } from "./float.ts";
import type { KindName, NodeData } from "./summary.ts";

/** A node of the tree of the verb `tape`. The field `value` is the float of a `num` or the position of a `var`. */
export interface TapeTree {
  readonly kind: KindName;
  readonly value: number;
  readonly parts: readonly TapeTree[];
  readonly data: NodeData;
}

/**
 * This function gives the tree of a number literal.
 *
 * @param value - The finite float of the literal.
 * @returns The tree of the literal.
 */
export function tapeNum(value: number): TapeTree {
  return { kind: "num", value, parts: [], data: {} };
}

/**
 * This function gives the tree of a variable.
 *
 * @param index - The position of the variable in the values of a call.
 * @returns The tree of the variable.
 */
export function tapeVar(index: number): TapeTree {
  return { kind: "var", value: index, parts: [], data: {} };
}

/**
 * This function gives the tree of one node from the trees of its parts.
 *
 * @param kind - The kind of the node.
 * @param parts - The trees of the parts, in the order of the value of the node.
 * @param data - The exponent of `pow` or the index of `root`.
 * @returns The tree of the node.
 */
export function tapeNode(kind: KindName, parts: readonly TapeTree[], data: NodeData = {}): TapeTree {
  if (parts.length === 0) throw new RangeError(`The kind ${kind} needs one part or more.`);
  return { kind, value: 0, parts, data };
}

const ADD = 1;
const SUB = 2;
const MUL = 3;
const DIV = 4;
const NEG = 5;
const LEAST = 6;
const MOST = 7;
const ONE = 8;
const SQRT = 9;
const ROOT = 10;
const LT = 11;
const LE = 12;
const EQ = 13;

/** The size of one instruction in the code: the operation, the result register and two operands. */
const WIDTH = 4;

/** The name of an operation of a tape, or `WIDTH`, the size of one instruction. */
export type TapeOp = "ADD" | "SUB" | "MUL" | "DIV" | "NEG" | "LEAST" | "MOST" | "ONE" | "SQRT" | "ROOT" | "LT" | "LE" | "EQ" | "WIDTH";

/** The numbers of the float operations of a tape, for a reader of its code. */
export const TAPE_OPS: Readonly<Record<TapeOp, number>> = { ADD, SUB, MUL, DIV, NEG, LEAST, MOST, ONE, SQRT, ROOT, LT, LE, EQ, WIDTH };

/** The operations of the kinds with two parts or a list of parts. */
const BINARY: Partial<Readonly<Record<KindName, number>>> = { add: ADD, sub: SUB, mul: MUL, div: DIV, min: LEAST, max: MOST, lt: LT, le: LE, eq: EQ };

/** The size of one load: the register of the variable and its position in the values of a call. */
const LOAD_WIDTH = 2;

/** A tape: the loads, the code, the first values of the registers and the register of the result. */
export interface Tape {
  /** A register and the position of its variable, for each variable that the tree reads. */
  readonly loads: Int32Array;
  /**
   * The instructions, each with `WIDTH` numbers. The last instruction gives the result, when the root has one. The code is
   * an `Int32Array`. An index of a `root` of `2^31` or more does not fit 32 bits, and then the code is a `Float64Array`.
   */
  readonly code: Int32Array | Float64Array;
  readonly values: Float64Array;
  readonly root: number;
}

/**
 * This function packs the code of a tape with no change of a number. A register and a position fit 32 bits at all times.
 * The index of a `root` can be each safe whole number, and a typed array of 32 bits cuts a larger one with no error.
 */
const packed = (code: readonly number[]): Int32Array | Float64Array => (code.every((v) => v === (v | 0)) ? Int32Array.from(code) : Float64Array.from(code));

/**
 * This function flattens a tree. A literal has a register with its value and no instruction. Equal parts of the tree share
 * one register.
 *
 * @param tree - The tree of the verb `tape`.
 * @returns The tape of the tree.
 */
export function flatten(tree: TapeTree): Tape {
  const loads: number[] = [];
  const code: number[] = [];
  const first: number[] = [];
  const register = (value: number): number => first.push(value) - 1;
  const known = new Map<string, number>();
  /** This function gives the register of a part. The first occurrence of the part makes it. */
  const once = (key: string, make: () => number): number => {
    const found = known.get(key);
    if (found !== undefined) return found;
    const made = make();
    known.set(key, made);
    return made;
  };
  const literal = (value: number): number => once(`num ${Object.is(value, -0) ? "-0" : value}`, () => register(value));
  const emit = (op: number, a: number, b: number): number =>
    once(`${op} ${a} ${b}`, () => {
      const target = register(0);
      code.push(op, target, a, b);
      return target;
    });
  const power = (base: number, exp: number): number => {
    const n = Math.abs(exp);
    if (n === 0) return emit(ONE, base, 0);
    let square = base;
    let result: number | undefined;
    for (let k = n; k > 0; k = Math.floor(k / 2)) {
      if (k % 2 === 1) result = result === undefined ? square : emit(MUL, result, square);
      if (k > 1) square = emit(MUL, square, square);
    }
    return exp > 0 ? (result as number) : emit(DIV, literal(1), result as number);
  };
  const walk = (t: TapeTree): number => {
    switch (t.kind) {
      case "num":
        return literal(t.value);
      case "var":
        return once(`var ${t.value}`, () => {
          const target = register(0);
          loads.push(target, t.value);
          return target;
        });
      case "neg":
        return emit(NEG, walk(t.parts[0] as TapeTree), 0);
      case "pow":
        return power(walk(t.parts[0] as TapeTree), t.data.exp as number);
      case "root": {
        const k = t.data.index as number;
        return emit(k === 2 ? SQRT : ROOT, walk(t.parts[0] as TapeTree), k);
      }
      default: {
        const op = BINARY[t.kind] as number;
        const [head, ...rest] = t.parts as readonly [TapeTree, ...TapeTree[]];
        return rest.reduce((left, part) => emit(op, left, walk(part)), walk(head));
      }
    }
  };
  const root = walk(tree);
  return { loads: Int32Array.from(loads), code: packed(code), values: Float64Array.from(first), root };
}

/** The one loop of the tape with the bound on. It writes the value and the bound of each register. */
function runTape({ loads, code }: Tape, val: Float64Array, err: Float64Array, inputs: ArrayLike<number>): void {
  for (let i = 0; i < loads.length; i += LOAD_WIDTH) {
    const v = inputs[loads[i + 1] as number] as number;
    val[loads[i] as number] = v;
    err[loads[i] as number] = v - v === 0 ? 0 : Infinity;
  }
  for (let pc = 0; pc < code.length; pc += WIDTH) {
    const target = code[pc + 1] as number;
    const a = code[pc + 2] as number;
    const b = code[pc + 3] as number;
    switch (code[pc]) {
      case ADD: {
        const v = (val[a] as number) + (val[b] as number);
        val[target] = v;
        err[target] = close(v, (err[a] as number) + (err[b] as number));
        break;
      }
      case SUB: {
        const v = (val[a] as number) - (val[b] as number);
        val[target] = v;
        err[target] = close(v, (err[a] as number) + (err[b] as number));
        break;
      }
      case MUL: {
        const x = val[a] as number;
        const y = val[b] as number;
        const v = x * y;
        val[target] = v;
        err[target] = mulError(v, x, err[a] as number, y, err[b] as number);
        break;
      }
      case DIV: {
        const y = val[b] as number;
        const v = (val[a] as number) / y;
        val[target] = v;
        err[target] = divError(v, err[a] as number, y, err[b] as number);
        break;
      }
      case NEG:
        val[target] = -(val[a] as number);
        err[target] = err[a] as number;
        break;
      case LEAST:
        val[target] = Math.min(val[a] as number, val[b] as number);
        err[target] = Math.max(err[a] as number, err[b] as number);
        break;
      case MOST:
        val[target] = Math.max(val[a] as number, val[b] as number);
        err[target] = Math.max(err[a] as number, err[b] as number);
        break;
      case ONE:
        val[target] = 1;
        err[target] = (err[a] as number) < Infinity ? 0 : Infinity;
        break;
      case SQRT: {
        const r = val[a] as number;
        const v = Math.sqrt(r);
        val[target] = v;
        err[target] = sqrtError(v, r, err[a] as number);
        break;
      }
      case ROOT: {
        const r = val[a] as number;
        const v = floatRoot(r, b);
        val[target] = v;
        err[target] = rootError(v, r, err[a] as number, b);
        break;
      }
      case LT:
      case LE:
      case EQ: {
        const x = val[a] as number;
        const y = val[b] as number;
        const op = code[pc];
        val[target] = (op === LT ? x < y : op === LE ? x <= y : x === y) ? 1 : 0;
        err[target] = comparisonError(op === LT ? "lt" : op === LE ? "le" : "eq", x, err[a] as number, y, err[b] as number);
        break;
      }
    }
  }
}

/**
 * This function gives the run of a tree: the function of the values of the variables.
 *
 * @param tree - The tree of the verb `tape`.
 * @returns The function that gives the value and the bound at one point.
 */
export function tapeOf(tree: TapeTree): (inputs: ArrayLike<number>) => FloatResult {
  const tape = flatten(tree);
  const { values, root } = tape;
  const err = new Float64Array(values.length);
  return (inputs) => {
    runTape(tape, values, err, inputs);
    return { value: values[root] as number, error: err[root] as number };
  };
}

/** The loop of the tape with the bound off. It writes only the value of each register. */
function runPlain({ loads, code }: Tape, val: Float64Array, inputs: ArrayLike<number>): void {
  for (let i = 0; i < loads.length; i += LOAD_WIDTH) val[loads[i] as number] = inputs[loads[i + 1] as number] as number;
  for (let pc = 0; pc < code.length; pc += WIDTH) {
    const target = code[pc + 1] as number;
    const x = val[code[pc + 2] as number] as number;
    const b = code[pc + 3] as number;
    switch (code[pc]) {
      case ADD:
        val[target] = x + (val[b] as number);
        break;
      case SUB:
        val[target] = x - (val[b] as number);
        break;
      case MUL:
        val[target] = x * (val[b] as number);
        break;
      case DIV:
        val[target] = x / (val[b] as number);
        break;
      case NEG:
        val[target] = -x;
        break;
      case LEAST:
        val[target] = Math.min(x, val[b] as number);
        break;
      case MOST:
        val[target] = Math.max(x, val[b] as number);
        break;
      case ONE:
        val[target] = 1;
        break;
      case SQRT:
        val[target] = Math.sqrt(x);
        break;
      case ROOT:
        val[target] = floatRoot(x, b);
        break;
      case LT:
        val[target] = x < (val[b] as number) ? 1 : 0;
        break;
      case LE:
        val[target] = x <= (val[b] as number) ? 1 : 0;
        break;
      case EQ:
        val[target] = x === (val[b] as number) ? 1 : 0;
        break;
    }
  }
}

/** The count of the points of one block of the form over columns. The registers of a small tape stay in the first cache. */
export const COLUMN_BLOCK = 128;

/**
 * One operation over a block of `n` points. It reads `a` from `ao` and `b` from `bo`, and it writes `t` from `to`. Each
 * operation has a loop of its own, so the loop has no choice of an operation.
 */
type Kernel = (n: number, t: Float64Array, to: number, a: Float64Array, ao: number, b: Float64Array, bo: number) => void;

/** The loops of the operations with registers as operands, by the number of the operation. */
const KERNELS: Readonly<Record<number, Kernel>> = {
  [ADD]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) + (b[bo + i] as number);
  },
  [SUB]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) - (b[bo + i] as number);
  },
  [MUL]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) * (b[bo + i] as number);
  },
  [DIV]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) / (b[bo + i] as number);
  },
  [NEG]: (n, t, to, a, ao) => {
    for (let i = 0; i < n; i++) t[to + i] = -(a[ao + i] as number);
  },
  [LEAST]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = Math.min(a[ao + i] as number, b[bo + i] as number);
  },
  [MOST]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = Math.max(a[ao + i] as number, b[bo + i] as number);
  },
  [ONE]: (n, t, to) => {
    for (let i = 0; i < n; i++) t[to + i] = 1;
  },
  [SQRT]: (n, t, to, a, ao) => {
    for (let i = 0; i < n; i++) t[to + i] = Math.sqrt(a[ao + i] as number);
  },
  [LT]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) < (b[bo + i] as number) ? 1 : 0;
  },
  [LE]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) <= (b[bo + i] as number) ? 1 : 0;
  },
  [EQ]: (n, t, to, a, ao, b, bo) => {
    for (let i = 0; i < n; i++) t[to + i] = (a[ao + i] as number) === (b[bo + i] as number) ? 1 : 0;
  },
};

/** The two forms of a tape with the bound off. */
export interface PlainRun {
  /** This function gives the value at one point. */
  readonly one: (inputs: ArrayLike<number>) => number;
  /** `true` when the tape has a power zero. It gives 1 also for a part that is `NaN`, so it hides the `NaN`. */
  readonly hides: boolean;
  /**
   * This function writes the value at each point of the columns into `out`. A column has the values of one variable. The
   * count of the points is the length of `out`.
   */
  readonly columns: (columns: readonly Float64Array[], out: Float64Array) => void;
}

/** This function gives the form of a tape over columns. The registers of the blocks come at the first call. */
function columnsOf({ loads, code, values, root }: Tape): PlainRun["columns"] {
  let blocks: Float64Array[] | undefined;
  /** The position of the variable of each register, or -1 for a register of a literal or an instruction. */
  const input = new Int32Array(values.length).fill(-1);
  for (let i = 0; i < loads.length; i += LOAD_WIDTH) input[loads[i] as number] = loads[i + 1] as number;
  return (columns, out) => {
    // A variable needs no block: an instruction reads its column.
    blocks ??= Array.from(values, (value, r) => new Float64Array((input[r] as number) >= 0 ? 0 : COLUMN_BLOCK).fill(value));
    const block = blocks;
    const from = (r: number): Float64Array => ((input[r] as number) >= 0 ? columns[input[r] as number] : block[r]) as Float64Array;
    for (let start = 0; start < out.length; start += COLUMN_BLOCK) {
      const n = Math.min(COLUMN_BLOCK, out.length - start);
      const offset = (r: number): number => ((input[r] as number) >= 0 ? start : 0);
      for (let pc = 0; pc < code.length; pc += WIDTH) {
        const op = code[pc] as number;
        const target = code[pc + 1] as number;
        const a = code[pc + 2] as number;
        const b = code[pc + 3] as number;
        // No instruction reads the root, so its values go to the output with no copy.
        const t = target === root ? out : (block[target] as Float64Array);
        const to = target === root ? start : 0;
        if (op === ROOT) {
          const radicand = from(a);
          const ao = offset(a);
          for (let i = 0; i < n; i++) t[to + i] = floatRoot(radicand[ao + i] as number, b);
        } else {
          // The operations with one operand have the register 0 or an index in `b`, and their loops do not read it.
          const one = op === NEG || op === SQRT || op === ONE;
          (KERNELS[op] as Kernel)(n, t, to, from(a), offset(a), from(one ? a : b), offset(one ? a : b));
        }
      }
      // A document that is one variable or one literal has no instruction.
      if (code.length === 0) for (let i = 0; i < n; i++) out[start + i] = from(root)[offset(root) + i] as number;
    }
  };
}

/**
 * This function gives the forms of a tree with the bound off. The float operations are those of `tapeOf`, so each value is
 * the value of `tapeOf`.
 *
 * @param tree - The tree of the verb `tape`.
 * @returns The form for one point and the form over columns.
 */
export function plainOf(tree: TapeTree): PlainRun {
  const tape = flatten(tree);
  const { values, root, code } = tape;
  return {
    hides: code.some((op, at) => at % WIDTH === 0 && op === ONE),
    one: (inputs) => {
      runPlain(tape, values, inputs);
      return values[root] as number;
    },
    columns: columnsOf(tape),
  };
}
