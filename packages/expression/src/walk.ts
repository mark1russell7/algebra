/**
 * The walks over the parts of a document. This module is the one place that knows where each kind keeps its parts. `pow`
 * has a `base`, `root` has a `radicand`, `neg` has one part, and the other kinds have a list. Each `switch` names each
 * kind, so a new kind gives a type error here until it has a rule.
 *
 * @packageDocumentation
 */
import type { Document, Expression } from "./schema.ts";

/** A list of two values or more: the parts of `add`, `mul`, `min` and `max`. */
export type Several<T> = readonly [T, T, ...T[]];

/** One rule for each kind of an expression. A rule takes the results of the parts of its node. */
export interface ExpressionRules<T> {
  num(value: number): T;
  var(name: string): T;
  add(parts: Several<T>): T;
  mul(parts: Several<T>): T;
  min(parts: Several<T>): T;
  max(parts: Several<T>): T;
  sub(a: T, b: T): T;
  div(a: T, b: T): T;
  neg(a: T): T;
  pow(base: T, exp: number): T;
  root(radicand: T, index: number): T;
}

/** One rule for each kind of a document: an expression or a comparison. */
export interface DocumentRules<T> extends ExpressionRules<T> {
  lt(a: T, b: T): T;
  le(a: T, b: T): T;
  eq(a: T, b: T): T;
}

/** The rules of some kinds, and one rule for each other kind. */
export interface SomeRules<T> extends Partial<DocumentRules<T>> {
  /**
   * This rule takes each node that has no rule of its own.
   *
   * @param doc - The node.
   * @param parts - The results of the parts of the node, in the order of `childrenOf`.
   */
  other(doc: Document, parts: readonly T[]): T;
}

/**
 * This function gives the parts of a node, in the order of its value. An exponent and an index are not parts.
 *
 * @param doc - The node.
 * @returns The parts. A literal and a variable have none.
 */
export function childrenOf(doc: Document): readonly Expression[] {
  switch (doc.type) {
    case "num":
    case "var":
      return [];
    case "neg":
      return [doc.value];
    case "pow":
      return [doc.value.base];
    case "root":
      return [doc.value.radicand];
    case "add":
    case "mul":
    case "min":
    case "max":
    case "sub":
    case "div":
    case "lt":
    case "le":
    case "eq":
      return doc.value;
  }
}

/**
 * This function computes one result from a document, from the leaves to the root. The rule of a node gets the results of
 * its parts, and the parts operate from the left to the right.
 *
 * @param doc - The document.
 * @param rules - One rule for each kind, or the rules of some kinds with the rule `other`.
 * @returns The result of the rule of the root.
 */
export function fold<T>(doc: Expression, rules: ExpressionRules<T>): T;
export function fold<T>(doc: Document, rules: DocumentRules<T> | SomeRules<T>): T;
export function fold<T>(doc: Document, rules: ExpressionRules<T> | SomeRules<T>): T {
  const parts = childrenOf(doc).map((part) => fold(part, rules as SomeRules<T>));
  const all = rules as DocumentRules<T>;
  if (all[doc.type] === undefined) return (rules as SomeRules<T>).other(doc, parts);
  const several = parts as unknown as Several<T>;
  const [a, b] = several;
  switch (doc.type) {
    case "num":
      return all.num(doc.value);
    case "var":
      return all.var(doc.value);
    case "add":
    case "mul":
    case "min":
    case "max":
      return all[doc.type](several);
    case "sub":
    case "div":
    case "lt":
    case "le":
    case "eq":
      return all[doc.type](a, b);
    case "neg":
      return all.neg(a);
    case "pow":
      return all.pow(a, doc.value.exp);
    case "root":
      return all.root(a, doc.value.index);
  }
}

/**
 * This function makes a node of the same kind with other parts. An exponent and an index stay.
 *
 * @param doc - The node. It does not change.
 * @param f - The function that gives the new part from a part.
 * @returns The new node. A literal and a variable have no parts, so they stay the same object.
 */
export function mapParts(doc: Expression, f: (part: Expression) => Expression): Expression;
export function mapParts(doc: Document, f: (part: Expression) => Expression): Document;
export function mapParts(doc: Document, f: (part: Expression) => Expression): Document {
  switch (doc.type) {
    case "num":
    case "var":
      return doc;
    case "neg":
      return { type: "neg", value: f(doc.value) };
    case "pow":
      return { type: "pow", value: { base: f(doc.value.base), exp: doc.value.exp } };
    case "root":
      return { type: "root", value: { radicand: f(doc.value.radicand), index: doc.value.index } };
    case "add":
    case "mul":
    case "min":
    case "max": {
      const [a, b, ...rest] = doc.value;
      return { type: doc.type, value: [f(a), f(b), ...rest.map((part) => f(part))] };
    }
    case "sub":
    case "div":
    case "lt":
    case "le":
    case "eq":
      return { type: doc.type, value: [f(doc.value[0]), f(doc.value[1])] };
  }
}
