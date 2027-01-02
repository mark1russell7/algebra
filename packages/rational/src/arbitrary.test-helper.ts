/**
 * The random values of the property tests as fast-check arbitraries, and the two neighbours of a double.
 */
import * as fc from "fast-check";
import { type Rational, rational } from "./index.ts";

/**
 * This function reads the count of cases of each property. A value that is not an integer of 1 or more gives an error,
 * because a property with no cases always passes.
 */
export function runsOf(text: string | undefined): number {
  const runs = Number(text ?? 1000);
  if (!Number.isSafeInteger(runs) || runs < 1) throw new RangeError(`PROPERTY_RUNS is not an integer of 1 or more: ${text}`);
  return runs;
}

/** This function gives the environment variables of the process. The build config has no Node types, so it reads them from `globalThis`. */
function environment(): Readonly<Record<string, string | undefined>> {
  return (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
}

/** The settings of each property. The variable `PROPERTY_RUNS` sets the count of cases. The seed is fixed, so each run is the same. */
export const SETTINGS: { readonly numRuns: number; readonly seed: number } = { numRuns: runsOf(environment()["PROPERTY_RUNS"]), seed: 0x1a2 };

/** An integer of up to `2^bits` with a sign. */
const signed = (bits: number): fc.Arbitrary<bigint> => fc.bigInt({ min: -(2n ** BigInt(bits)), max: 2n ** BigInt(bits) });

/** Signed integers. Most are small, and some have up to 200 bits. */
export const integerArbitrary: fc.Arbitrary<bigint> = fc.oneof({ weight: 5, arbitrary: signed(8) }, { weight: 3, arbitrary: signed(60) }, { weight: 2, arbitrary: signed(200) });

/** Rationals. Some are 0, and some are integers. */
export const rationalArbitrary: fc.Arbitrary<Rational> = fc
  .tuple(integerArbitrary, fc.oneof({ weight: 1, arbitrary: fc.constant(1n) }, { weight: 4, arbitrary: integerArbitrary.filter((d) => d !== 0n) }))
  .map(([n, d]) => rational(n, d));

/** Finite doubles from each scale, with the subnormals and the extremes. */
export const doubleArbitrary: fc.Arbitrary<number> = fc.double({ noNaN: true, noDefaultInfinity: true });

/**
 * This function gives the next double up from a finite double. `@mark1russell7/interval` has the same function, but its
 * entry `/structure` imports this package, so an import here makes a cycle.
 */
export function nextUp(x: number): number {
  if (x === 0) return Number.MIN_VALUE;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const bits = view.getBigUint64(0);
  view.setBigUint64(0, x > 0 ? bits + 1n : bits - 1n);
  return view.getFloat64(0);
}

/** This function gives the next double down from a finite double. */
export function nextDown(x: number): number {
  return -nextUp(-x);
}
