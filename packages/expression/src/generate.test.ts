import { describe, expect, it } from "vitest";
import { DEGENERATE_WHOLES, type Document, documentSchema, expressionSchema, fold, random, randomExpression } from "./index.ts";

// These values come from the copy of mulberry32 that this package had before it used rigor-generators. Thus the
// corpus and each kept record keep the same documents after the move.
const GOLDEN: readonly (readonly [number, readonly number[]])[] = [
  [0, [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197, 0.1462021479383111]],
  [1, [0.6270739405881613, 0.002735721180215478, 0.5274470399599522, 0.9810509674716741]],
  [0xdeadbeef, [0.9413696140982211, 0.26719574979506433, 0.772033357527107, 0.35816076025366783]],
];

/** This function gives the exponents and the indices of a document. */
const wholes = (doc: Document): { exps: number[]; indices: number[] } =>
  fold(doc, {
    pow: (base, exp) => ({ exps: [...base.exps, exp], indices: base.indices }),
    root: (radicand, index) => ({ exps: radicand.exps, indices: [...radicand.indices, index] }),
    other: (_, parts) => ({ exps: parts.flatMap((p) => p.exps), indices: parts.flatMap((p) => p.indices) }),
  });

describe("the options of the generator", () => {
  const all = (options: Parameters<typeof randomExpression>[1]) => {
    const rnd = random(5);
    const found = Array.from({ length: 2000 }, () => randomExpression(rnd, options));
    for (const doc of found) expect(expressionSchema.safeParse(doc).success).toBe(true);
    return { found, exps: found.flatMap((d) => wholes(d).exps), indices: found.flatMap((d) => wholes(d).indices) };
  };

  it("draw the index of a root from the range", () => {
    const { indices } = all({ indices: [7, 9] });
    expect([...new Set(indices)].sort()).toEqual([7, 8, 9]);
    expect([...new Set(all({}).indices)].sort()).toEqual([2, 3, 4, 5]);
  });

  it("draw each near-degenerate whole number as an index, and as an exponent of each sign", () => {
    const { exps, indices } = all({ degenerateWholes: 1 });
    const sorted = (xs: readonly number[]): number[] => [...new Set(xs)].sort((a, b) => a - b);
    expect(sorted(indices)).toEqual(DEGENERATE_WHOLES);
    expect(sorted(exps)).toEqual(sorted(DEGENERATE_WHOLES.flatMap((k) => [k, -k])));
    expect(DEGENERATE_WHOLES).toEqual(expect.arrayContaining([2 ** 31 - 1, 2 ** 31, 2 ** 32 + 3]));
  });

  it("draw no random number for a near-degenerate whole when the option is off", () => {
    expect(all({ degenerateWholes: 0 }).found).toEqual(all({}).found);
    expect(documentSchema.safeParse(all({}).found[0]).success).toBe(true);
  });
});

describe("random", () => {
  it("gives the values of the old copy of mulberry32 for each seed", () => {
    for (const [seed, values] of GOLDEN) {
      const next = random(seed);
      expect(values.map(() => next()), `seed ${seed}`).toEqual(values);
    }
  });
});
