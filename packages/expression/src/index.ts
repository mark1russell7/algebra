/**
 * Expression documents on coeval: the kinds, the walks, a summary of each node, a zod schema and a seeded generator. The
 * evaluators are `float` (closures and a tape), `interval`, `static`, `ball`, `exact` and `bigfloat`. The function
 * `addVerb` adds one more.
 *
 * @packageDocumentation
 */
export { interval } from "@mark1russell7/interval";
export type { Interval } from "@mark1russell7/interval";
export { childrenOf, fold, mapParts } from "./walk.ts";
export type { DocumentRules, ExpressionRules, Several, SomeRules } from "./walk.ts";
export { costMonoid, freeMonoid, combine, numSummary, varSummary } from "./summary.ts";
export type { ComparisonKind, ExpressionKind, KindName, Monoid, NodeData, Summary } from "./summary.ts";
export { comparisonSchema, documentSchema, expressionSchema, readDocument, VARIABLE_NAME } from "./schema.ts";
export { DEPTH_LIMIT } from "./survey.ts";
export { KINDS, PART_COUNTS, SHAPES } from "./shapes.ts";
export type { PartCount, Shape } from "./shapes.ts";
export { addVerb } from "./verb.ts";
export type { VerbRules } from "./verb.ts";
export type { Binary, Comparison, Document, Expression, Nary, Neg, Num, Pow, Root, Var } from "./schema.ts";
export {
  BALL,
  BIGFLOAT,
  compileBall,
  compileBigfloat,
  compileExact,
  compileClosures,
  compileFloat,
  compileInterval,
  compileStatic,
  compileTape,
  expressionMachine,
  expressionWorld,
  EXACT,
  FLOAT,
  INTERVAL,
  STATIC,
  staticBound,
  SUMMARY,
  summarize,
  TAPE,
  TAPE_ABOVE,
  tapeProgram,
  nodesOf,
} from "./kinds.ts";
export type { BallFunction, BigfloatClaim, BigfloatFunction, BigfloatResult, CompileOptions, CompileTapeOptions, ExactFunction, FloatEngine, FloatFunction, IntervalFunction, PlainFunction, StaticFunction, SummarizeOptions, TapeProgram } from "./kinds.ts";
export { TAPE_OPS } from "./tape.ts";
export type { Tape, TapeOp } from "./tape.ts";
export { floatRoot, rootError, UNIT_ROUNDOFF } from "./float.ts";
export type { FloatResult } from "./float.ts";
export { NO_CLAIM } from "./interval-evaluator.ts";
export type { Enclosure, IntervalInput } from "./interval-evaluator.ts";
export { MAX_PRECISION, MAX_ROOT_INDEX } from "./bigfloat-evaluator.ts";
export type { BigEnclosure, BigInput, BigInterval } from "./bigfloat-evaluator.ts";
export { EXACT_BITS } from "./exact.ts";
export type { ExactResult } from "./exact.ts";
export type { StaticBound } from "./static-bound.ts";
export type { Ball, BallInput } from "./ball.ts";
export { decideBall, decideBigfloat, decideExact, decideFloat, decideInterval, signOfBall, signOfBigfloat, signOfExact, signOfFloat, signOfInterval } from "./decide.ts";
export type { Sign, Truth } from "./decide.ts";
export { DEGENERATE_CONSTANTS, DEGENERATE_WHOLES, random, randomComparison, randomExpression } from "./generate.ts";
export type { GenerateOptions, InnerKind, Random } from "./generate.ts";
