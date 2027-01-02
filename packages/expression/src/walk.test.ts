import { describe, expect, it } from "vitest";
import { childrenOf, type Document, type Expression, fold, type KindName, KINDS, mapParts, type Shape, SHAPES, summarize } from "./index.ts";
import { add, c, div, docs, made, mul, n, pow, root, sub } from "./oracle.test-helper.ts";

const [x, y, z] = [n("x"), n("y"), n("z")];

/** One node of each kind. A new kind gives a type error here. */
const NODES: Readonly<Record<KindName, Document>> = {
  num: c(7),
  var: x,
  add: add(x, y, z),
  mul: mul(x, y, z),
  min: { type: "min", value: [x, y, z] },
  max: { type: "max", value: [x, y, z] },
  sub: sub(x, y),
  div: div(x, y),
  neg: { type: "neg", value: x },
  pow: pow(x, 5),
  root: root(x, 3),
  lt: { type: "lt", value: [x, y] },
  le: { type: "le", value: [x, y] },
  eq: { type: "eq", value: [x, y] },
};

/** This function reads the parts of a value by the shape that coeval reads. */
function partsByShape(shape: Shape, value: unknown): unknown[] {
  if (shape.shape === "term") return [value];
  if (shape.shape === "list") return [...(value as unknown[])];
  if (shape.shape === "record") return Object.entries(shape.fields).flatMap(([name, field]) => partsByShape(field as Shape, (value as Record<string, unknown>)[name]));
  return [];
}

describe("childrenOf", () => {
  it.each(KINDS)("gives the parts of the kind %s that coeval finds by its shape", (kind) => {
    const doc = NODES[kind];
    expect(childrenOf(doc)).toEqual(partsByShape(SHAPES[kind], doc.value));
  });
});

describe("fold", () => {
  /** The rules that write a document as text. */
  const list = (name: string) => (parts: readonly string[]) => `${name}(${parts.join(" ")})`;
  const two = (name: string) => (a: string, b: string) => `${name}(${a} ${b})`;
  const text = {
    num: String,
    var: (name: string) => name,
    add: list("add"),
    mul: list("mul"),
    min: list("min"),
    max: list("max"),
    sub: two("sub"),
    div: two("div"),
    neg: (a: string) => `neg(${a})`,
    pow: (base: string, exp: number) => `pow(${base} ${exp})`,
    root: (radicand: string, index: number) => `root(${radicand} ${index})`,
    lt: two("lt"),
    le: two("le"),
    eq: two("eq"),
  };

  it("gives each rule the results of its parts in their order, and the exponent or the index", () => {
    expect(KINDS.map((kind) => fold(NODES[kind], text))).toEqual([
      "7", "x", "add(x y z)", "mul(x y z)", "min(x y z)", "max(x y z)", "sub(x y)", "div(x y)", "neg(x)", "pow(x 5)", "root(x 3)", "lt(x y)", "le(x y)", "eq(x y)",
    ]);
    expect(fold(sub(pow(add(x, c(1)), 2), root(y, 3)), text)).toBe("sub(pow(add(x 1) 2) root(y 3))");
  });

  it("operates the parts from the left to the right, before their node", () => {
    const seen: string[] = [];
    fold<void>(sub(mul(x, y), z), { var: (name) => void seen.push(name), other: (doc) => void seen.push(doc.type) });
    expect(seen).toEqual(["x", "y", "mul", "z", "sub"]);
  });

  it("gives a kind with no rule of its own to the rule `other`, with the node and the results of its parts", () => {
    const count = (doc: Document): number => fold<number>(doc, { other: (_, parts) => parts.reduce((a, b) => a + b, 1) });
    for (const doc of docs(71, 300)) expect(count(doc)).toBe(Object.values(made(summarize(doc)).cost).reduce((a, b) => a + b, 0));
  });

  it("needs a rule for each kind that the document can have", () => {
    const { lt: _lt, ...noLess } = text;
    const { root: _root, ...noRoot } = text;
    // @ts-expect-error a document can be a comparison, and the rules have no `lt`
    expect(() => fold(NODES.lt, noLess)).toThrow(TypeError);
    // @ts-expect-error an expression can be a root, and the rules have no `root`
    expect(() => fold(NODES.root as Expression, noRoot)).toThrow(TypeError);
  });
});

describe("mapParts", () => {
  it("keeps each node when the function keeps each part, and does not change the old node", () => {
    for (const doc of Object.values(NODES)) {
      const before = JSON.stringify(doc);
      expect(mapParts(doc, (part) => part)).toEqual(doc);
      const other = mapParts(doc, () => z);
      expect(other.type).toBe(doc.type);
      expect(childrenOf(other)).toEqual(childrenOf(doc).map(() => z));
      expect(JSON.stringify(doc)).toBe(before);
    }
    expect(mapParts(NODES.pow, () => z)).toEqual(pow(z, 5));
    expect(mapParts(NODES.root, () => z)).toEqual(root(z, 3));
  });
});
