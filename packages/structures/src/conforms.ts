/**
 * The check of a structure against the table of the levels.
 *
 * @packageDocumentation
 */
import { LAWS } from "./laws.ts";
import { fieldOf, inputsOf, LEVELS, levelsBelow, operationFields, partSpecifications, requiredLaws } from "./levels.ts";
import { sharedLaws } from "./shared.ts";
import type { AnyStructure, LawName, StructureMap } from "./structure.ts";

const MAP_LAWS: readonly LawName[] = ["keepsOperations", "keepsIdentities", "keepsInverses", "keepsOrder"];

/** This function gives the problems of the claims of a map. A homomorphism claims each shared law, and another map can refute it. */
const mapProblems = (map: StructureMap<unknown, unknown>, claims: Readonly<Partial<Record<LawName, true>>>): readonly string[] => {
  const shared = sharedLaws(map.source, map.target);
  const refuted = new Set((map.refuted ?? []).map((entry) => entry.law));
  const homomorphism = map.level === "homomorphism";
  return [
    ...(shared.length === 0 ? ["the source and the target share no operation"] : []),
    ...shared
      .filter((law) => claims[law] !== true && (homomorphism || !refuted.has(law)))
      .map((law) => (homomorphism ? `no claim of ${law}` : `no claim and no refutation of ${law}`)),
    ...MAP_LAWS.filter((law) => claims[law] === true && !shared.includes(law)).map((law) => `the source and the target share no operation for ${law}`),
  ];
};

/**
 * This function gives each way in which a structure does not agree with the table. It does not start an operation.
 * A problem is a missing operation, part or law, a part at a low level, or a part with another carrier. A law that
 * is both claimed and refuted is a problem too. This function examines the inputs of a construction as well.
 *
 * @returns The problems as text. An empty list means that the structure conforms, with its parts.
 */
export const conforms = (structure: AnyStructure): readonly string[] => {
  const problems: string[] = [];
  const report = (text: string): void => {
    problems.push(`${structure.name}: ${text}`);
  };
  if (!Object.hasOwn(LEVELS, structure.level)) return [`${structure.name}: there is no level ${structure.level}`];
  const claims = (structure.claims ?? {}) as Readonly<Partial<Record<LawName, true>>>;
  if ((structure.carrier as unknown) === undefined) report("no carrier");
  for (const field of operationFields(structure.level)) {
    if (fieldOf(structure, field) === undefined) report(`no operation ${field}`);
  }
  for (const field of levelsBelow(structure.level).flatMap((level) => LEVELS[level].data ?? [])) {
    if (Object.keys(fieldOf(structure, field) ?? {}).length === 0) report(`the field ${field} is empty`);
  }
  for (const name of requiredLaws(structure.level)) {
    if (claims[name] !== true) report(`no claim of ${name}`);
  }
  for (const name of new Set([...(Object.keys(claims) as LawName[]), ...(structure.refuted ?? []).map((entry) => entry.law)])) {
    if (!Object.hasOwn(LAWS, name)) {
      report(`there is no law ${name}`);
      continue;
    }
    if (!levelsBelow(structure.level).includes(LAWS[name].level)) report(`the level does not have the law ${name}`);
    for (const field of LAWS[name].needs ?? []) {
      if (fieldOf(structure, field) === undefined) report(`the law ${name} needs the field ${field}`);
    }
  }
  for (const refuted of structure.refuted ?? []) {
    if (claims[refuted.law] === true) report(`the law ${refuted.law} is both claimed and refuted`);
  }
  for (const specification of partSpecifications(structure.level)) {
    const part = fieldOf(structure, specification.field) as AnyStructure | undefined;
    if (part === undefined) {
      if (specification.optional !== true) report(`no part ${specification.field}`);
      continue;
    }
    if (specification.level !== "any" && !levelsBelow(part.level).includes(specification.level)) report(`the part ${specification.field} is below ${specification.level}`);
    const partClaims = part.claims as Readonly<Partial<Record<LawName, true>>>;
    for (const name of specification.laws) {
      if (partClaims[name] !== true) report(`the part ${specification.field} has no claim of ${name}`);
    }
    if (specification.ownCarrier !== true && part.carrier !== structure.carrier) report(`the part ${specification.field} has another carrier`);
    problems.push(...conforms(part));
  }
  if (problems.length === 0 && levelsBelow(structure.level).includes("structure-map")) {
    for (const problem of mapProblems(structure as StructureMap<unknown, unknown>, claims)) report(problem);
  }
  for (const [, input] of inputsOf(structure)) problems.push(...conforms(input));
  return problems;
};
