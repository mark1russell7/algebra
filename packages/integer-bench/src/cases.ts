/**
 * The cases of the bench of `convolve`. A case is a pair of seeded lists of integers. Its facts are the length of the
 * shorter list, the bits of each coefficient, and its shape. The shape `square` has two lists of the same length. The
 * shape `long` has a second list that is `LONG_FACTOR` times longer. The id of a case is
 * `n<length>-b<bits>-<shape>`, for example `n64-b16-square`.
 *
 * @packageDocumentation
 */
import { random, seedOf } from "@mark1russell7/rigor-generators";

/** The shape of a case: two lists of the same length, or a second list that is `LONG_FACTOR` times longer. */
export type Shape = "square" | "long";

/** The facts of one case. */
export interface CaseSpec {
  /** The length of the shorter list. The method `auto` of `convolve` selects its method by this length. */
  readonly length: number;
  /** The count of bits of each coefficient. */
  readonly bits: number;
  readonly shape: Shape;
}

/** The lengths of the cases of the shape `square`. */
export const LENGTHS: readonly number[] = [4, 8, 12, 16, 24, 32, 48, 64, 128, 256, 1024];

/** The bits of the coefficients of the cases of the shape `square`. */
export const BITS: readonly number[] = [16, 64, 256];

/** The lengths of the cases of the shape `long`, each with 64 bits. */
export const LONG_LENGTHS: readonly number[] = [8, 16, 32, 64];

/** The second list of a case of the shape `long` has this count of items for each item of the first list. */
export const LONG_FACTOR = 8;

/** This function gives the id of a case. */
export const caseId = (spec: CaseSpec): string => `n${spec.length}-b${spec.bits}-${spec.shape}`;

/**
 * This function gives the facts of a case from its id.
 *
 * @throws RangeError when the id is not `n<length>-b<bits>-<shape>` with a length and bits of 1 or more.
 */
export function parseCase(id: string): CaseSpec {
  const match = /^n([1-9]\d*)-b([1-9]\d*)-(square|long)$/.exec(id);
  if (match === null) throw new RangeError(`The id of a case is n<length>-b<bits>-<square | long>, not ${id}.`);
  return { length: Number(match[1]), bits: Number(match[2]), shape: match[3] as Shape };
}

/** This function gives each case of the bench: each length with each bits for `square`, and the cases of `long`. */
export function allCases(): CaseSpec[] {
  const square = LENGTHS.flatMap((length) => BITS.map((bits): CaseSpec => ({ length, bits, shape: "square" })));
  const long = LONG_LENGTHS.map((length): CaseSpec => ({ length, bits: 64, shape: "long" }));
  return [...square, ...long];
}

/**
 * This function gives the two lists of a case. The seed comes from the id, so each process makes the same lists. Each
 * coefficient has exactly `bits` bits and a random sign.
 */
export function listsOf(spec: CaseSpec): [bigint[], bigint[]] {
  const rnd = random(seedOf(caseId(spec)));
  const top = 1n << BigInt(spec.bits - 1);
  const item = (): bigint => {
    let value = 0n;
    for (let made = 0; made < spec.bits; made += 24) value = (value << 24n) | BigInt(rnd.below(1 << 24));
    value = (value & (top - 1n)) | top;
    return rnd.chance(0.5) ? -value : value;
  };
  const other = spec.shape === "long" ? spec.length * LONG_FACTOR : spec.length;
  return [Array.from({ length: spec.length }, item), Array.from({ length: other }, item)];
}
