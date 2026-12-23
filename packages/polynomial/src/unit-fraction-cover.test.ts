import { type ClassCover, type ClassFamily, classCover, ERDOS_STRAUS, SIERPINSKI } from "@mark1russell7/integer/unit-fractions";
import { rational } from "@mark1russell7/rational";
import { describe, expect, it } from "vitest";
import * as A8 from "./index.ts";

// The second check of the families of @mark1russell7/integer/unit-fractions. It is in this package, because integer is a
// dependency of rational and of this package: a test in integer that imports them makes a cycle of the workspace.

const M = 840n;
const four = classCover(ERDOS_STRAUS, M);
const five = classCover(SIERPINSKI, M);

/** This function gives the product of two polynomials of A8. A product within the limits does not give `no claim`. */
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

describe("the second check of the unit-fraction families", () => {
  it("finds each identity exact with the polynomials of A8", () => {
    expect(four.families.length).toBe(840 - 6);
    for (const cover of [four, five]) for (const family of cover.families) expect(identityInA8(cover, family), family.rule).toBe(true);
  });

  it("finds a changed coefficient not exact", () => {
    const family = four.families[10] as ClassFamily;
    const changed: ClassFamily = { ...family, z: family.z.map((c, i) => (i === 0 ? c + 1n : c)) };
    expect(identityInA8(four, changed)).toBe(false);
  });
});
