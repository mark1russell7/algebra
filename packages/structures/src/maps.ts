/**
 * This file has the maps between structures. A homomorphism claims each law of the operations that its two structures share.
 *
 * @packageDocumentation
 */
import { INTEGER_ADD, INTEGER_MUL, INTEGER_RING, INTEGERS } from "./integers.ts";
import { integersMod } from "./integers-mod.ts";
import { sharedLaws } from "./shared.ts";
import type { Action, AnyStructure, Carrier, Homomorphism, Structure } from "./structure.ts";

/** The definition of a homomorphism. The function `homomorphism` finds the laws. */
export interface HomomorphismDefinition<A, B> {
  readonly name: string;
  /** The symbol of the map. The default is the name. */
  readonly symbol?: string;
  readonly source: Structure<A> & { readonly carrier: Carrier<A> };
  readonly target: Structure<B> & { readonly carrier: Carrier<B> };
  readonly apply: (a: A) => B;
  /** The way back. A map with a way back claims that it is injective, so it has no loss. */
  readonly back?: (b: B) => A | undefined;
}

/**
 * This function makes a homomorphism from a map. The result claims each law of the shared operations. It does not start
 * the map: `checkClaims` tests the claims.
 *
 * @param definition - The two structures and the map.
 * @returns The homomorphism, as data.
 */
export const homomorphism = <A, B>(definition: HomomorphismDefinition<A, B>): Homomorphism<A, B> => {
  const { name, source, target, apply, back } = definition;
  const symbol = definition.symbol ?? name;
  return {
    level: "homomorphism",
    name,
    carrier: source.carrier,
    source,
    target,
    map: { name, symbol, arity: 1, apply },
    ...(back === undefined ? {} : { back: { name: `${name} back`, symbol: `${symbol}⁻¹`, arity: 1, apply: back } }),
    claims: {
      mapClosed: true,
      ...Object.fromEntries(sharedLaws(source as AnyStructure, target as AnyStructure).map((law) => [law, true])),
      ...(back === undefined ? {} : { injective: true }),
    },
  };
};

/**
 * This function gives the homomorphism from the integers to the integers modulo `n`. It has a loss, so it has no way back.
 *
 * @param modulus - The modulus.
 * @throws RangeError when the modulus is out of the range of `integersMod`.
 */
export const residueMap = (modulus: bigint): Homomorphism<bigint, bigint> =>
  homomorphism({
    name: `Z → Z/${modulus}`,
    symbol: `mod ${modulus}`,
    source: INTEGER_RING,
    target: integersMod(modulus),
    apply: (a) => ((a % modulus) + modulus) % modulus,
  });

/** The action of the integers on the integers by multiplication. Each integer keeps the add. */
export const INTEGER_SCALING: Action<bigint, bigint> = {
  level: "action",
  name: "Z on Z",
  carrier: INTEGERS,
  actor: INTEGER_MUL,
  act: { name: "scale", symbol: "•", arity: 2, apply: (g, p) => g * p },
  over: INTEGER_ADD,
  claims: { actionClosed: true, actionIdentity: true, actionAssociative: true, actionDistributive: true },
};
