/**
 * The operations that two structures share. A map between the structures keeps these operations, or it states its loss.
 *
 * @packageDocumentation
 */
import { fieldOf, operationFields, partSpecifications } from "./levels.ts";
import type { AnyStructure, Binary, Constant, LawName, Relation, Unary } from "./structure.ts";

/** The operations that a source and a target have in the same fields, as pairs. The source is first. */
export interface SharedOperations {
  readonly operations: readonly (readonly [Binary<unknown>, Binary<unknown>])[];
  readonly identities: readonly (readonly [Constant<unknown>, Constant<unknown>])[];
  readonly inverses: readonly (readonly [Unary<unknown>, Unary<unknown>])[];
  readonly orders: readonly (readonly [Relation<unknown>, Relation<unknown>])[];
}

/** This function gives the operations of a structure and of its parts on the same carrier, by their paths. */
const operationsOf = (structure: AnyStructure, path = ""): ReadonlyMap<string, unknown> =>
  new Map<string, unknown>([
    ...operationFields(structure.level).map((field) => [`${path}${field}`, fieldOf(structure, field)] as const),
    ...partSpecifications(structure.level)
      .filter((part) => part.ownCarrier !== true && fieldOf(structure, part.field) !== undefined)
      .flatMap((part) => [...operationsOf(fieldOf(structure, part.field) as AnyStructure, `${path}${part.field}/`)]),
  ]);

/**
 * This function finds the operations that two structures share. An operation is shared when both structures have it in
 * the same field of the same part. A ring and a field share `additive/op`, but not the inverse of the units.
 *
 * @param source - The first structure.
 * @param target - The second structure.
 */
export const sharedOperations = (source: AnyStructure, target: AnyStructure): SharedOperations => {
  const [from, to] = [operationsOf(source), operationsOf(target)];
  const pairsOf = <O>(field: string): readonly (readonly [O, O])[] =>
    [...from]
      .filter(([path, operation]) => path.split("/").at(-1) === field && operation !== undefined && to.get(path) !== undefined)
      .map(([path, operation]) => [operation as O, to.get(path) as O]);
  return { operations: pairsOf("op"), identities: pairsOf("identity"), inverses: pairsOf("inverse"), orders: pairsOf("leq") };
};

/** This function gives the laws that a map between two structures claims or refutes: one law for each kind of shared operation. */
export const sharedLaws = (source: AnyStructure, target: AnyStructure): readonly LawName[] => {
  const shared = sharedOperations(source, target);
  return [
    ...(shared.operations.length > 0 ? (["keepsOperations"] as const) : []),
    ...(shared.identities.length > 0 ? (["keepsIdentities"] as const) : []),
    ...(shared.inverses.length > 0 ? (["keepsInverses"] as const) : []),
    ...(shared.orders.length > 0 ? (["keepsOrder"] as const) : []),
  ];
};
