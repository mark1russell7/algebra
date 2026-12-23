import { random, type Random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { CONVOLVE_LIMIT, type ConvolveMethod, convolve, crt, extendedGcd, gcd, lcm, mod, modInverse, modPow } from "./index.ts";

/** The count of seeded cases of each property. */
const RUNS = 1000;

/** This function gives a random integer of 1 to `bits` bits. Its sign is random when `signed` is true. */
function big(rnd: Random, bits: number, signed = true): bigint {
  const length = rnd.int(1, bits);
  let value = 0n;
  for (let made = 0; made < length; made += 24) value = (value << 24n) | BigInt(rnd.below(1 << 24));
  value &= (1n << BigInt(length)) - 1n;
  return signed && rnd.chance(0.5) ? -value : value;
}

/** This function gives a random modulus from 1 to 2^bits. */
const modulusOf = (rnd: Random, bits: number): bigint => big(rnd, bits, false) + 1n;

describe("gcd, lcm and extendedGcd", () => {
  it("gives a common divisor that is the greatest, and lcm · gcd = |a · b|", () => {
    const rnd = random(101);
    for (let i = 0; i < RUNS; i += 1) {
      const [a, b] = [big(rnd, 90), big(rnd, 90)];
      const g = gcd(a, b);
      expect(g >= 0n).toBe(true);
      if (g === 0n) {
        expect([a, b]).toEqual([0n, 0n]);
        continue;
      }
      expect([a % g, b % g]).toEqual([0n, 0n]);
      expect(gcd(a / g, b / g)).toBe(1n);
      expect(lcm(a, b) * g).toBe(a * b < 0n ? -(a * b) : a * b);
    }
    expect([gcd(0n, 0n), gcd(0n, -6n), lcm(0n, 5n), lcm(-4n, 6n)]).toEqual([0n, 6n, 0n, 12n]);
  });

  it("gives the identity of Bézout", () => {
    const rnd = random(102);
    for (let i = 0; i < RUNS; i += 1) {
      const [a, b] = [big(rnd, 120), big(rnd, 120)];
      const { gcd: g, x, y } = extendedGcd(a, b);
      expect(g).toBe(gcd(a, b));
      expect(a * x + b * y).toBe(g);
    }
  });
});

describe("mod, modPow and modInverse", () => {
  it("gives the least residue that is not negative", () => {
    const rnd = random(103);
    for (let i = 0; i < RUNS; i += 1) {
      const [a, m] = [big(rnd, 100), modulusOf(rnd, 60)];
      const r = mod(a, m);
      expect(r >= 0n && r < m).toBe(true);
      expect((a - r) % m).toBe(0n);
    }
  });

  it("agrees with repeated multiplication", () => {
    const rnd = random(104);
    for (let i = 0; i < RUNS; i += 1) {
      const [base, m, e] = [big(rnd, 80), modulusOf(rnd, 48), rnd.int(0, 150)];
      let expected = 1n % m;
      for (let j = 0; j < e; j += 1) expected = mod(expected * base, m);
      expect(modPow(base, BigInt(e), m)).toBe(expected);
    }
  });

  it("adds the exponents of a product for long exponents", () => {
    const rnd = random(105);
    for (let i = 0; i < RUNS; i += 1) {
      const [base, m, e, f] = [big(rnd, 80), modulusOf(rnd, 64), big(rnd, 200, false), big(rnd, 200, false)];
      expect(modPow(base, e + f, m)).toBe(mod(modPow(base, e, m) * modPow(base, f, m), m));
    }
  });

  it("gives an inverse, or no inverse when a and m have a common divisor", () => {
    const rnd = random(106);
    let inverses = 0;
    for (let i = 0; i < RUNS; i += 1) {
      const [a, m] = [big(rnd, 70), modulusOf(rnd, 70)];
      const inverse = modInverse(a, m);
      if (gcd(a, m) !== 1n) {
        expect(inverse).toBeUndefined();
        continue;
      }
      inverses += 1;
      expect(inverse !== undefined && inverse >= 0n && inverse < m).toBe(true);
      expect(mod(a * (inverse ?? 0n), m)).toBe(1n % m);
      expect(modPow(a, -3n, m)).toBe(modPow(inverse ?? 0n, 3n, m));
    }
    expect(inverses).toBeGreaterThan(RUNS / 4);
  });

  it("refuses a modulus less than 1, and a negative power with no inverse", () => {
    expect(() => mod(3n, 0n)).toThrow(RangeError);
    expect(() => modPow(2n, 3n, -5n)).toThrow(RangeError);
    expect(() => modInverse(2n, 0n)).toThrow(RangeError);
    expect(() => modPow(2n, -1n, 4n)).toThrow(RangeError);
    expect(modPow(7n, 0n, 1n)).toBe(0n);
  });
});

describe("crt", () => {
  it("gives the least solution, or no solution when a search of each residue finds none", () => {
    const rnd = random(107);
    let none = 0;
    for (let i = 0; i < RUNS; i += 1) {
      const list = Array.from({ length: rnd.int(1, 3) }, () => ({ residue: big(rnd, 40), modulus: BigInt(rnd.int(1, 30)) }));
      const whole = list.reduce((l, c) => lcm(l, c.modulus), 1n);
      const small = list.map((c) => ({ r: Number(mod(c.residue, c.modulus)), m: Number(c.modulus) }));
      const fits = (n: number): boolean => small.every((c) => n % c.m === c.r);
      let least: number | undefined;
      for (let n = 0; n < Number(whole) && least === undefined; n += 1) if (fits(n)) least = n;
      const result = crt(list);
      if (least === undefined) {
        none += 1;
        expect(result).toBeUndefined();
      } else {
        expect(result).toEqual({ residue: BigInt(least), modulus: whole });
      }
    }
    expect(none).toBeGreaterThan(RUNS / 10);
    expect(crt([])).toEqual({ residue: 0n, modulus: 1n });
  });

  it("solves congruences with long coprime moduli", () => {
    const rnd = random(108);
    for (let i = 0; i < RUNS; i += 1) {
      const list = [{ residue: big(rnd, 90), modulus: modulusOf(rnd, 80) }];
      for (let j = rnd.int(1, 3); j > 0; j -= 1) {
        let m = modulusOf(rnd, 80);
        while (list.some((c) => gcd(c.modulus, m) !== 1n)) m = modulusOf(rnd, 80);
        list.push({ residue: big(rnd, 90), modulus: m });
      }
      const result = crt(list);
      const product = list.reduce((p, c) => p * c.modulus, 1n);
      expect(result?.modulus).toBe(product);
      const residue = result?.residue ?? -1n;
      expect(residue >= 0n && residue < product).toBe(true);
      for (const c of list) expect(mod(residue - c.residue, c.modulus)).toBe(0n);
    }
  });
});

describe("convolve", () => {
  it("gives the coefficients of the product of two polynomials", () => {
    const rnd = random(109);
    const at = (p: readonly bigint[], t: bigint): bigint => p.reduceRight((v, c) => v * t + c, 0n);
    for (let i = 0; i < RUNS; i += 1) {
      const a = Array.from({ length: rnd.int(1, 12) }, () => big(rnd, 64));
      const b = Array.from({ length: rnd.int(1, 12) }, () => big(rnd, 64));
      const c = convolve(a, b);
      expect(c.length).toBe(a.length + b.length - 1);
      for (const t of [-3n, 0n, 1n, 2n, 1n << 70n]) expect(at(c, t)).toBe(at(a, t) * at(b, t));
    }
    expect(convolve([], [1n, 2n])).toEqual([]);
  });

  const METHODS: readonly ConvolveMethod[] = ["auto", "schoolbook", "kronecker"];
  const at = (p: readonly bigint[], t: bigint): bigint => p.reduceRight((v, c) => v * t + c, 0n);
  /** This function examines one pair of lists: each method gives the same list, and the list is the product. */
  const expectProduct = (a: readonly bigint[], b: readonly bigint[]): void => {
    const [first, ...others] = METHODS.map((method) => convolve(a, b, { method }));
    for (const other of others) expect(other).toEqual(first);
    expect(first?.length).toBe(a.length === 0 || b.length === 0 ? 0 : a.length + b.length - 1);
    for (const t of [-3n, 0n, 1n, 2n, 1n << 70n]) expect(at(first ?? [], t)).toBe(at(a, t) * at(b, t));
  };

  it("gives the same list with each method, for short and long lists and each sign", () => {
    const rnd = random(110);
    for (let i = 0; i < 300; i += 1) {
      const bits = rnd.pick([1, 8, 64, 300]);
      const zeros = rnd.pick([0, 0.5, 0.95]);
      const item = (): bigint => (rnd.chance(zeros) ? 0n : big(rnd, bits, rnd.chance(0.8)));
      const a = Array.from({ length: rnd.int(1, 2 * CONVOLVE_LIMIT + 5) }, item);
      const b = Array.from({ length: rnd.int(1, 2 * CONVOLVE_LIMIT + 5) }, item);
      expectProduct(a, b);
    }
  });

  it("gives the right list when each coefficient of the result is at its bound", () => {
    for (const bits of [1, 3, 4, 5, 63, 64, 65, 200]) {
      const top = (1n << BigInt(bits)) - 1n;
      for (const n of [1, 2, 3, 15, 16, 17, CONVOLVE_LIMIT, 100]) {
        const ones = new Array<bigint>(n).fill(top);
        const signs = ones.map((v, i) => (i % 2 === 0 ? v : -v));
        expectProduct(ones, ones);
        expectProduct(ones, ones.map((v) => -v));
        expectProduct(signs, signs);
        expectProduct(signs, ones);
        expectProduct([top], ones);
        expectProduct([-top], signs);
      }
    }
  });

  it("gives zeros for a list of zeros, and refuses a method that is not known", () => {
    expectProduct([0n, 0n, 0n], [1n, -2n]);
    expectProduct(new Array<bigint>(50).fill(0n), new Array<bigint>(50).fill(7n));
    expect(convolve([0n], [5n], { method: "kronecker" })).toEqual([0n]);
    expect(convolve([], [], { method: "kronecker" })).toEqual([]);
    expect(() => convolve([1n], [1n], { method: "fft" as ConvolveMethod })).toThrow(RangeError);
    expect(() => convolve([], [], { method: "fft" as ConvolveMethod })).toThrow(RangeError);
  });
});
