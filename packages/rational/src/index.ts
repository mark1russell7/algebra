// @mark1russell7/rational: exact rationals over bigint, always in lowest terms.
export type { Rational } from "./rational.ts";
// The one gcd of the repository is the gcd of @mark1russell7/integer. This package exports it again for its users.
export { gcd } from "@mark1russell7/integer";
export {
  ONE,
  RATIONAL_RING,
  ZERO,
  abs,
  add,
  ceil,
  cmp,
  compare,
  div,
  equals,
  floor,
  fromDecimal,
  fromFloat,
  fromNumber,
  inverse,
  isInteger,
  mul,
  neg,
  pow,
  root,
  integerRoot,
  rational,
  sign,
  sub,
  toNumber,
  toString,
} from "./rational.ts";
