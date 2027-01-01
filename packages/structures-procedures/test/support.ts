/** The type libraries of the tests: one with a wrong operation, and one that stops the check with an error. */
import * as integer from "@mark1russell7/integer/structure";
import type { TypeForm } from "@mark1russell7/structures/catalog";
import type { TypeLibrary } from "../src/index.ts";

const [INTEGER] = integer.TYPES as unknown as readonly [TypeForm<bigint>];
const exports = { "./structure": "./src/structure.ts" };

/** A library with an add that gives its first value. So the add is not commutative. */
export const WRONG: TypeLibrary = {
  manifest: { name: "wrong", exports },
  entry: { TYPES: [{ ...INTEGER, structures: [{ ...integer.INTEGER_ADD, op: { ...integer.INTEGER_ADD.op, apply: (a: bigint) => a } }], maps: [] }] },
};

/** The text of the error of `BROKEN`. No signal can have it. */
export const PRIVATE_TEXT = "a private text";

const noSample: TypeForm<bigint>["domain"] = {
  ...INTEGER.domain,
  sample: () => {
    throw new RangeError(PRIVATE_TEXT);
  },
};

/** A library with a sampler that throws. The check does not catch this error. */
export const BROKEN: TypeLibrary = {
  manifest: { name: "broken", exports },
  entry: { TYPES: [{ name: "bigint", domain: noSample, codecs: [{ ...INTEGER.codecs[0]!, carrier: noSample }], structures: [{ ...integer.INTEGER_ADD, carrier: noSample }], maps: [] }] },
};
