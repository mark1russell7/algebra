// @mark1russell7/linear/structure: the vectors over the rationals as data: the domain, the text, the add group, the scaling and the map of a matrix.
/**
 * The entry `/structure` of the package: the type of the vectors in the form of a type library. The structures are built
 * from the structures of the rationals.
 *
 * @packageDocumentation
 */
import { type Rational, add, mul, neg, toString, ZERO } from "@mark1russell7/rational";
import { RATIONAL_MUL, RATIONAL_TEXT, RATIONALS } from "@mark1russell7/rational/structure";
import type { Action, Carrier, Codec, Commutative, Decoded, Group, Homomorphism, TypeForm } from "@mark1russell7/structures/catalog";
import { type Matrix, type Vector, columnsOf, matrix, multiply } from "./vector.ts";

/** The vectors of one dimension over the rationals. The rationals act on the add group by the scaling. */
export interface VectorSpace {
  /** The count of entries of each vector. */
  readonly dimension: number;
  readonly domain: Carrier<Vector>;
  /** A vector as a list of the texts of its entries. */
  readonly text: Codec<Vector>;
  readonly add: Commutative<Group<Vector>>;
  /** The product of a rational and a vector. It keeps the add of the vectors. */
  readonly scaling: Action<Rational, Vector>;
}

const REFUSAL = "a vector is a list of the texts of its entries, with one text for each dimension";

/**
 * This function gives the vector space of a dimension.
 *
 * @param dimension - The count of entries. It is an integer of 0 or more.
 * @throws {RangeError} The dimension is not an integer of 0 or more.
 */
export const vectorSpace = (dimension: number): VectorSpace => {
  if (!Number.isSafeInteger(dimension) || dimension < 0) throw new RangeError(`linear: ${dimension} is not a dimension`);
  const name = `Q^${dimension}`;
  const domain: Carrier<Vector> = {
    name,
    description: `the lists of ${dimension} rationals`,
    exact: true,
    equals: (a, b) => a.length === b.length && a.every((value, i) => RATIONALS.equals(value, b[i]!)),
    contains: (a) => Array.isArray(a) && a.length === dimension && a.every(RATIONALS.contains),
    sample: (random) => Array.from({ length: dimension }, () => RATIONALS.sample(random)),
    show: (a) => `(${a.map(toString).join(", ")})`,
  };
  const addition: Commutative<Group<Vector>> = {
    level: "group",
    name: `${name} (+)`,
    carrier: domain,
    op: { name: "add", symbol: "+", arity: 2, apply: (a, b) => a.map((value, i) => add(value, b[i]!)) },
    identity: { name: "zero", symbol: "0", arity: 0, value: Array.from({ length: dimension }, () => ZERO) },
    inverse: { name: "neg", symbol: "-", arity: 1, apply: (a) => a.map(neg) },
    claims: {
      closed: true,
      associative: true,
      commutative: true,
      leftIdentity: true,
      rightIdentity: true,
      inverseClosed: true,
      leftInverse: true,
      rightInverse: true,
    },
  };
  return {
    dimension,
    domain,
    text: {
      level: "codec",
      name: `${name} as texts`,
      carrier: domain,
      encode: { name: "encode", symbol: "encode", arity: 1, apply: (a) => a.map(toString) },
      decode: {
        name: "decode",
        symbol: "decode",
        arity: 1,
        apply: (json): Decoded<Vector> => {
          if (!Array.isArray(json) || json.length !== dimension) return { tag: "err", error: REFUSAL };
          const value: Rational[] = [];
          for (const entry of json) {
            const decoded = RATIONAL_TEXT.decode.apply(entry);
            if (decoded.tag === "err") return decoded;
            value.push(decoded.value);
          }
          return { tag: "ok", value };
        },
      },
      foreign: [null, "0", {}, Array.from({ length: dimension + 1 }, () => "0"), ...(dimension === 0 ? [] : [[], Array.from({ length: dimension }, () => "2/4")])],
      claims: { encodesToJson: true, decodesBack: true, refusesForeign: true },
    },
    add: addition,
    scaling: {
      level: "action",
      name: `Q on ${name}`,
      carrier: domain,
      actor: RATIONAL_MUL,
      act: { name: "scale", symbol: "•", arity: 2, apply: (scalar, a) => a.map((value) => mul(scalar, value)) },
      over: addition,
      claims: { actionClosed: true, actionIdentity: true, actionAssociative: true, actionDistributive: true },
    },
  };
};

/**
 * This function gives the map of a matrix as data: it sends a vector `x` to `m x`. The map keeps the add, so it is a
 * homomorphism of the add groups.
 *
 * @param m - The matrix. It has one column for each entry of a source, and one row for each entry of a target.
 * @param source - The vector space of the arguments.
 * @param target - The vector space of the results.
 * @throws {RangeError} The size of the matrix does not agree with the two spaces.
 */
export const matrixMap = (m: Matrix, source: VectorSpace, target: VectorSpace): Homomorphism<Vector, Vector> => {
  if (m.length !== target.dimension || (m.length > 0 && columnsOf(m) !== source.dimension)) {
    throw new RangeError(`linear: the matrix does not send ${source.domain.name} to ${target.domain.name}`);
  }
  return {
    level: "homomorphism",
    name: `${source.domain.name} → ${target.domain.name}`,
    carrier: source.domain,
    source: source.add,
    target: target.add,
    map: { name: "multiply", symbol: "m·", arity: 1, apply: (x) => multiply(m, x) },
    claims: { mapClosed: true, keepsOperations: true, keepsIdentities: true, keepsInverses: true },
  };
};

/** The vectors of dimension 2. */
export const PLANE: VectorSpace = vectorSpace(2);

/** The vectors of dimension 3. */
export const SPACE: VectorSpace = vectorSpace(3);

/** The types of this library, with the dimension 3 as the example. The function `checkPackage` of `@mark1russell7/structures/catalog` reads this list. */
export const TYPES: readonly TypeForm<Vector>[] = [
  {
    name: "Vector",
    domain: SPACE.domain,
    codecs: [SPACE.text],
    structures: [SPACE.add, SPACE.scaling],
    maps: [matrixMap(matrix([[1, "1/2", 0], [0, -1, "3/4"]]), SPACE, PLANE)],
  },
];
