import * as A8 from "@algebra/polynomial";
import { rational } from "@mark1russell7/rational";
import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { checkCover } from "./check.ts";
import { type ClassCover, type ClassFamily, classCover, leastK } from "./cover.ts";
import { coverFromJson, coverToJson } from "./json.ts";
import { ERDOS_STRAUS, findTriple, SIERPINSKI, type Triple } from "./triple.ts";

const M = 840n;
const MORDELL = [1n, 121n, 169n, 289n, 361n, 529n];
const FIVE = [1n, 121n, 181n, 211n, 331n, 361n, 421n, 571n, 601n];
const four = classCover(ERDOS_STRAUS, M);
const five = classCover(SIERPINSKI, M);

/** This function gives the product of two polynomials of A8. A product within the limits is never `no claim`. */
function times(a: A8.Polynomial, b: A8.Polynomial): A8.Polynomial {
  const product = A8.multiply(a, b, A8.LIMITS);
  if (typeof product === "string") throw new Error("The product is past the limits of A8.");
  return product;
}

/** This function gives a polynomial of A8 in the variable k from integer coefficients, the lowest degree first. */
const inK = (coefficients: readonly bigint[]): A8.Polynomial => A8.fromCoefficients(coefficients.map((c) => A8.constant(rational(c))), "k");

/** This function examines the identity of a family again, with the general polynomials of A8 over exact rationals. */
function identityInA8(cover: ClassCover, family: ClassFamily): boolean {
  const [x, y, z, n] = [inK(family.x), inK(family.y), inK(family.z), inK([family.residue, cover.modulus])];
  const left = A8.scale(times(times(x, y), z), rational(cover.problem.numerator));
  const right = times(n, A8.sum([times(x, y), times(y, z), times(z, x)]));
  return A8.subtract(left, right).terms.length === 0;
}

/** This function gives a copy of a cover with one family changed. */
function withFamily(cover: ClassCover, index: number, change: (family: ClassFamily) => ClassFamily): ClassCover {
  return { ...cover, families: cover.families.map((f, i) => (i === index ? change(f) : f)) };
}

describe("classCover", () => {
  it("leaves open exactly the 6 classes of Mordell for 4/n with distinct values, modulo 840", () => {
    expect(four.open).toEqual(MORDELL);
    expect(four.families.length).toBe(840 - 6);
    expect(checkCover(four)).toEqual({ ok: true, failures: [] });
  });

  it("leaves open 9 classes for 5/n modulo 840, a computed fact of these families", () => {
    expect(five.open).toEqual(FIVE);
    expect(checkCover(five)).toEqual({ ok: true, failures: [] });
  });

  it("leaves more classes open with the families of the types I and II only: the base", () => {
    const base4 = classCover(ERDOS_STRAUS, M, { scaled: false });
    const base5 = classCover(SIERPINSKI, M, { scaled: false });
    expect([base4.open.length, base5.open.length]).toEqual([135, 90]);
    expect([checkCover(base4).ok, checkCover(base5).ok]).toEqual([true, true]);
    for (const r of MORDELL) expect(base4.open).toContain(r);
  });

  it("gives the same text at each run, and the text gives the same cover", () => {
    const text = coverToJson(four);
    expect(coverToJson(classCover(ERDOS_STRAUS, M))).toBe(text);
    expect(coverFromJson(text)).toEqual(four);
  });
});

describe("the second check", () => {
  it("finds each identity exact with the polynomials of A8", () => {
    for (const cover of [four, five]) for (const family of cover.families) expect(identityInA8(cover, family), family.rule).toBe(true);
  });
});

describe("checkCover", () => {
  it("fails for each changed coefficient", () => {
    const rnd = random(301);
    for (let i = 0; i < 200; i += 1) {
      const cover = rnd.pick([four, five]);
      const index = rnd.below(cover.families.length);
      const name = rnd.pick(["x", "y", "z"] as const);
      const changed = withFamily(cover, index, (f) => {
        const p = [...f[name]];
        const at = rnd.below(p.length);
        p[at] = (p[at] ?? 0n) + (rnd.chance(0.5) ? 1n : -1n);
        return { ...f, [name]: p };
      });
      expect(checkCover(changed).ok).toBe(false);
    }
  });

  it("fails for a removed family, a family twice, or a residue outside the classes", () => {
    expect(checkCover({ ...four, families: four.families.slice(1) }).ok).toBe(false);
    expect(checkCover({ ...four, families: [...four.families, four.families[5] as ClassFamily] }).ok).toBe(false);
    expect(checkCover({ ...four, open: [...four.open, 1000n] }).ok).toBe(false);
    expect(checkCover({ ...four, open: four.open.slice(1) }).ok).toBe(false);
  });

  it("fails when the order of the values is wrong for distinct values", () => {
    const result = checkCover(withFamily(four, 10, (f) => ({ ...f, x: f.z, z: f.x })));
    expect(result.ok).toBe(false);
    expect(result.failures.join(" ")).toContain("not positive");
  });

  it("examines the small triples below the shift", () => {
    const index = four.families.findIndex((f) => f.residue === 3n);
    const family = four.families[index] as ClassFamily;
    const first = leastK(ERDOS_STRAUS, M, family.residue);
    const small = [0n, 1n, 2n].map((j): Triple => findTriple(ERDOS_STRAUS, family.residue + M * (first + j)) ?? [0n, 0n, 0n]);
    const raised = withFamily(four, index, (f) => ({ ...f, shift: first + 3n, small }));
    expect(checkCover(raised)).toEqual({ ok: true, failures: [] });
    const changed = small.map((t, j): Triple => (j === 1 ? [t[0], t[1], t[2] + 1n] : t));
    expect(checkCover(withFamily(raised, index, (f) => ({ ...f, small: changed }))).ok).toBe(false);
    expect(checkCover(withFamily(raised, index, (f) => ({ ...f, small: small.slice(0, 2) }))).ok).toBe(false);
    expect(checkCover(withFamily(four, index, (f) => ({ ...f, shift: first - 1n }))).ok).toBe(false);
  });
});
