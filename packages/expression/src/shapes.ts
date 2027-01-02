/**
 * The shape of the value of each kind, and the count of its parts. The coeval kinds, the schema and each verb read this
 * one table.
 *
 * @packageDocumentation
 */
import type { Kind } from "@mark1russell7/coeval";
import type { KindName } from "./summary.ts";

/** The shape of the value of a kind (the field `parts` of a coeval kind). */
export type Shape = NonNullable<Kind["parts"]>;

const list: Shape = { shape: "list" };
const term: Shape = { shape: "term" };

/** The shape of the value of each kind. */
export const SHAPES: Readonly<Record<KindName, Shape>> = {
  num: { shape: "number" },
  var: { shape: "text" },
  add: list,
  mul: list,
  min: list,
  max: list,
  sub: list,
  div: list,
  neg: term,
  pow: {
    shape: "record",
    fields: { base: term, exp: { shape: "number", whole: true } },
    required: ["base", "exp"],
    closed: true,
  },
  root: {
    shape: "record",
    fields: { radicand: term, index: { shape: "number", whole: true, min: 2 } },
    required: ["radicand", "index"],
    closed: true,
  },
  lt: list,
  le: list,
  eq: list,
};

/** The name of each kind, in a fixed order. */
export const KINDS = Object.keys(SHAPES) as readonly KindName[];

/** The smallest and the largest count of the parts of a node. */
export type PartCount = readonly [least: number, most: number];

const NONE: PartCount = [0, 0];
const ONE: PartCount = [1, 1];
const TWO: PartCount = [2, 2];
const MANY: PartCount = [2, Infinity];

/** The count of the parts of each kind. The shape `list` of coeval holds no count, so this table states it. */
export const PART_COUNTS: Readonly<Record<KindName, PartCount>> = {
  num: NONE,
  var: NONE,
  add: MANY,
  mul: MANY,
  min: MANY,
  max: MANY,
  sub: TWO,
  div: TWO,
  neg: ONE,
  pow: ONE,
  root: ONE,
  lt: TWO,
  le: TWO,
  eq: TWO,
};
