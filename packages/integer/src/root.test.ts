import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { bitLength, extendedGcd, gcd, integerRoot, lcm } from "./index.ts";
import { rootStart } from "./root.ts";

const RUNS = 1000;

describe("bitLength", () => {
  it("counts the bits on each side of each power of 2", () => {
    expect([bitLength(0n), bitLength(1n), bitLength(2n), bitLength(3n)]).toEqual([0, 1, 2, 2]);
    for (let bits = 2; bits < 300; bits += 1) {
      const power = 1n << BigInt(bits);
      expect([bitLength(power - 1n), bitLength(power), bitLength(power + 1n)]).toEqual([bits, bits + 1, bits + 1]);
    }
  });

  it("refuses a negative value", () => {
    expect(() => bitLength(-1n)).toThrow(RangeError);
  });
});

describe("integerRoot", () => {
  /** This function examines the definition of the floor of the root. */
  const expectFloor = (n: bigint, k: number): void => {
    const r = integerRoot(n, k);
    expect(r ** BigInt(k) <= n && (r + 1n) ** BigInt(k) > n, `root ${r} of ${n}, k ${k}`).toBe(true);
  };

  it("gives the floor of the root for each small value and index", () => {
    for (let n = 0n; n < 400n; n += 1n) for (let k = 1; k < 12; k += 1) expectFloor(n, k);
  });

  it("gives the floor of the root next to a power and for random values", () => {
    const draw = random(201);
    for (let run = 0; run < RUNS; run += 1) {
      const k = draw.int(1, 40);
      const r = (BigInt(draw.int(1, 2 ** 31)) << BigInt(draw.int(0, 60))) + BigInt(draw.int(0, 2 ** 31));
      const power = r ** BigInt(k);
      expect([integerRoot(power - 1n, k), integerRoot(power, k), integerRoot(power + 1n, k)]).toEqual([r - 1n, r, k === 1 ? r + 1n : r]);
      expectFloor(power + BigInt(draw.int(0, 2 ** 31)) * r, k);
    }
  });

  it("gives 1 at once for an index of the count of bits or more", () => {
    // without this rule the power needs more memory than a bigint can have
    for (const k of [7, 8, 2 ** 31, Number.MAX_SAFE_INTEGER, 1e300]) expect(integerRoot(100n, k)).toBe(1n);
    expect(integerRoot(64n, 6)).toBe(2n);
    expect(integerRoot(63n, 6)).toBe(1n);
  });

  it("refuses a bad index for each value, and a negative value", () => {
    for (const k of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      for (const n of [0n, 1n, 100n]) expect(() => integerRoot(n, k), `index ${k}`).toThrow("not an index of a root");
    }
    expect(() => integerRoot(-1n, 3)).toThrow(RangeError);
  });

  it("starts the search at the root or above it, and close to it", () => {
    const draw = random(202);
    for (let run = 0; run < RUNS; run += 1) {
      const n = (BigInt(draw.int(1, 2 ** 31)) << BigInt(draw.int(0, 20_000))) + BigInt(draw.int(0, 2 ** 31));
      const k = draw.int(2, 400);
      const start = rootStart(n, k);
      const root = integerRoot(n, k);
      expect(start ** BigInt(k) >= n, `start ${start} of ${n}, k ${k}`).toBe(true);
      // a start at a power of 2 is up to two times the root, and then the count of steps grows with the index
      expect((start - root - 2n) << 30n <= root, `start ${start}, root ${root}, k ${k}`).toBe(true);
    }
  });
});

describe("the divisors", () => {
  it("refuse a value that is not a bigint", () => {
    // a remainder of plain numbers is never `0n`, so without this test the search has no end
    const foreign: readonly [unknown, unknown][] = [[1, 2], [1n, 2], [1, 2n], ["1", "2"], [undefined, 1n]];
    for (const [a, b] of foreign) {
      for (const apply of [gcd, extendedGcd, lcm]) expect(() => apply(a as bigint, b as bigint)).toThrow(TypeError);
    }
  });
});
