/**
 * The zod schema of the expression documents. A document is a coeval envelope `{ type, value }`. Each child is an
 * envelope too: the schema permits no bare values.
 *
 * @packageDocumentation
 */
import { fail, ok } from "@mark1russell7/coeval";
import type { Result } from "@mark1russell7/coeval";
import { z } from "zod";
import { PART_COUNTS } from "./shapes.ts";
import type { KindName } from "./summary.ts";
import { DEPTH_LIMIT, survey } from "./survey.ts";

/**
 * A number literal: a finite float that means its exact binary value. The schema refuses `-0`, because JSON writes it
 * as `0` and the real value is the same.
 */
export interface Num {
  readonly type: "num";
  readonly value: number;
}
/** A variable. Its name starts with a letter or `_`, and has only letters, digits and `_`. */
export interface Var {
  readonly type: "var";
  readonly value: string;
}
/** A sum, product, smallest or largest of two parts or more. */
export interface Nary {
  readonly type: "add" | "mul" | "min" | "max";
  readonly value: readonly [Expression, Expression, ...Expression[]];
}
/** A difference or quotient of two parts. */
export interface Binary {
  readonly type: "sub" | "div";
  readonly value: readonly [Expression, Expression];
}
/** A negation of one part. */
export interface Neg {
  readonly type: "neg";
  readonly value: Expression;
}
/** A whole power of a part. The power zero gives one, also for a base of zero. */
export interface Pow {
  readonly type: "pow";
  readonly value: { readonly base: Expression; readonly exp: number };
}
/** The real root of a part, with a whole index of 2 or more. An even root of a negative value has no real value. */
export interface Root {
  readonly type: "root";
  readonly value: { readonly radicand: Expression; readonly index: number };
}
/** An expression: a document whose value is a real number. */
export type Expression = Num | Var | Nary | Binary | Neg | Pow | Root;

/** A comparison of two expressions: `<`, `<=` or `=`. Its value is true or false. */
export interface Comparison {
  readonly type: "lt" | "le" | "eq";
  readonly value: readonly [Expression, Expression];
}

/** A document of this package: an expression or a comparison. */
export type Document = Expression | Comparison;

/** The pattern of a variable name. */
export const VARIABLE_NAME: RegExp = /^[A-Za-z_][A-Za-z0-9_]*$/;

const finite = z
  .number()
  .refine(Number.isFinite, "A number literal must be finite.")
  .refine((v) => !Object.is(v, -0), "Write the number literal -0 as 0.");

/** This function gives the schema of a list of parts, with the count of the table `PART_COUNTS`. */
function partsOf<T>(kind: KindName): z.ZodType<T> {
  const [least, most] = PART_COUNTS[kind];
  const first = Array.from({ length: least }, () => expression) as [z.ZodType, ...z.ZodType[]];
  return (most === least ? z.tuple(first) : z.tuple(first, expression)) as unknown as z.ZodType<T>;
}

/** This function gives the schema of each kind of an expression. */
const kindsOfExpression = () =>
  [
    z.strictObject({ type: z.literal("num"), value: finite }),
    z.strictObject({ type: z.literal("var"), value: z.string().regex(VARIABLE_NAME) }),
    z.strictObject({ type: z.enum(["add", "mul", "min", "max"]), value: partsOf<Nary["value"]>("add") }),
    z.strictObject({ type: z.enum(["sub", "div"]), value: partsOf<Binary["value"]>("sub") }),
    z.strictObject({ type: z.literal("neg"), value: expression }),
    z.strictObject({ type: z.literal("pow"), value: z.strictObject({ base: expression, exp: z.number().int() }) }),
    z.strictObject({ type: z.literal("root"), value: z.strictObject({ radicand: expression, index: z.number().int().min(2) }) }),
  ] as const;

/** The recursive schema, with no look at the depth. */
const expression: z.ZodType<Expression> = z.lazy(() => z.discriminatedUnion("type", kindsOfExpression()));
const comparison = z.strictObject({ type: z.enum(["lt", "le", "eq"]), value: partsOf<Comparison["value"]>("lt") });

/**
 * This function puts a check of the depth before a recursive schema. The recursive schema ends the stack on a value of
 * some thousands of levels. The check uses a loop, so such a value gives an issue and not an exception.
 */
const shallow = <T>(schema: z.ZodType<T>): z.ZodType<T> =>
  z
    .unknown()
    .refine((value) => survey(value).depth <= DEPTH_LIMIT, `The document is deeper than ${DEPTH_LIMIT} levels.`)
    .pipe(schema) as unknown as z.ZodType<T>;

/** The schema of an expression. A value deeper than `DEPTH_LIMIT` gives an issue. */
export const expressionSchema: z.ZodType<Expression> = shallow(expression);

/** The schema of a comparison. A value deeper than `DEPTH_LIMIT` gives an issue. */
export const comparisonSchema: z.ZodType<Comparison> = shallow(comparison);

/** The schema of a document: an expression or a comparison. A value deeper than `DEPTH_LIMIT` gives an issue. */
export const documentSchema: z.ZodType<Document> = shallow(z.lazy(() => z.discriminatedUnion("type", [...kindsOfExpression(), comparison])));

/**
 * This function reads a document from a value of outside, for example from parsed JSON. It does not throw.
 *
 * @param value - The value.
 * @returns The document. Else the error `#DEPTH!` for a value deeper than `DEPTH_LIMIT`, or the error `#VALUE!` with the
 *   place and the text of the first issue.
 */
export function readDocument(value: unknown): Result<Document> {
  if (survey(value).depth > DEPTH_LIMIT) return fail("#DEPTH!", `The document is deeper than ${DEPTH_LIMIT} levels.`);
  const read = documentSchema.safeParse(value);
  if (read.success) return ok(read.data);
  const issue = read.error.issues[0];
  const place = issue === undefined || issue.path.length === 0 ? "the root" : issue.path.join(".");
  return fail("#VALUE!", `The value is not a document at ${place}: ${issue?.message ?? "no issue"}`);
}
