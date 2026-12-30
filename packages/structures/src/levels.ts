/**
 * The levels, as data. The types of `structure.ts` state the reduction for the compiler. This table states it for a
 * consumer: the levels below, and the operations, parts and laws that each level adds.
 *
 * @packageDocumentation
 */
import type { AnyStructure, LawName, Level } from "./structure.ts";

/** A part of a structure: a field that holds a structure, at a level, with extra laws. */
export interface PartSpecification {
  /** The name of the field. */
  readonly field: string;
  /** The lowest level of the part. The value `any` accepts each level. */
  readonly level: Level | "any";
  /** The laws that the part claims in addition to the laws of its level. */
  readonly laws: readonly LawName[];
  /** `true` when the part has another carrier than its structure, for example the units of a field. */
  readonly ownCarrier?: true;
  /** `true` when a structure of the level can have no such part. */
  readonly optional?: true;
}

/** What one level adds to the levels below it. */
export interface LevelSpecification {
  readonly level: Level;
  readonly below: readonly Level[];
  /** The names of the fields that hold operations. */
  readonly operations: readonly string[];
  /** The parts. A part with the field of a part below replaces it: the field must then be stronger. */
  readonly parts: readonly PartSpecification[];
  readonly laws: readonly LawName[];
  /** The names of the fields that hold the data of the laws. Each field must have at least one entry. */
  readonly data?: readonly string[];
}

const semilattice: readonly LawName[] = ["commutative", "idempotent"];

/** The table of the levels. */
export const LEVELS: Readonly<Record<Level, LevelSpecification>> = {
  magma: { level: "magma", below: [], operations: ["op"], parts: [], laws: ["closed"] },
  semigroup: { level: "semigroup", below: ["magma"], operations: [], parts: [], laws: ["associative"] },
  "unital-magma": {
    level: "unital-magma",
    below: ["magma"],
    operations: ["identity"],
    parts: [],
    laws: ["leftIdentity", "rightIdentity"],
  },
  monoid: { level: "monoid", below: ["semigroup", "unital-magma"], operations: [], parts: [], laws: [] },
  group: {
    level: "group",
    below: ["monoid"],
    operations: ["inverse"],
    parts: [],
    laws: ["inverseClosed", "leftInverse", "rightInverse"],
  },
  ring: {
    level: "ring",
    below: [],
    operations: [],
    parts: [
      { field: "additive", level: "group", laws: ["commutative"] },
      { field: "multiplicative", level: "monoid", laws: [] },
    ],
    laws: ["leftDistributive", "rightDistributive"],
  },
  field: {
    level: "field",
    below: ["ring"],
    operations: [],
    parts: [
      { field: "multiplicative", level: "monoid", laws: ["commutative"] },
      { field: "units", level: "group", laws: ["commutative"], ownCarrier: true },
    ],
    laws: ["nontrivial", "unitsAreNonzero", "unitsAgree"],
  },
  order: {
    level: "order",
    below: [],
    operations: ["leq"],
    parts: [],
    laws: ["reflexive", "antisymmetric", "transitive"],
  },
  lattice: {
    level: "lattice",
    below: ["order"],
    operations: [],
    parts: [
      { field: "meet", level: "semigroup", laws: semilattice },
      { field: "join", level: "semigroup", laws: semilattice },
    ],
    laws: ["meetAgrees", "joinAgrees", "meetAbsorbs", "joinAbsorbs"],
  },
  "bounded-lattice": {
    level: "bounded-lattice",
    below: ["lattice"],
    operations: [],
    parts: [
      { field: "meet", level: "monoid", laws: semilattice },
      { field: "join", level: "monoid", laws: semilattice },
    ],
    laws: [],
  },
  "boolean-algebra": {
    level: "boolean-algebra",
    below: ["bounded-lattice"],
    operations: ["complement"],
    parts: [],
    laws: ["distributive", "complementClosed", "complementMeets", "complementJoins"],
  },
  choice: {
    level: "choice",
    below: ["bounded-lattice"],
    operations: ["next", "previous"],
    parts: [{ field: "names", level: "codec", laws: [] }],
    laws: ["distributive", "total", "nextCovers", "previousCovers"],
  },
  "normal-subgroup": {
    level: "normal-subgroup",
    below: [],
    operations: ["member", "reduce"],
    parts: [{ field: "group", level: "group", laws: [] }],
    laws: ["reduceSettles", "memberAgrees", "congruentLeft", "congruentRight"],
  },
  ideal: {
    level: "ideal",
    below: ["normal-subgroup"],
    operations: [],
    parts: [
      { field: "ring", level: "ring", laws: [] },
      { field: "group", level: "group", laws: ["commutative"] },
    ],
    laws: ["absorbsLeft", "absorbsRight"],
  },
  "structure-map": {
    level: "structure-map",
    below: [],
    operations: ["map"],
    parts: [
      { field: "source", level: "any", laws: [] },
      { field: "target", level: "any", laws: [], ownCarrier: true },
    ],
    laws: ["mapClosed"],
  },
  // The laws of a homomorphism follow from its two structures. The function `conforms` finds them.
  homomorphism: { level: "homomorphism", below: ["structure-map"], operations: [], parts: [], laws: [] },
  codec: {
    level: "codec",
    below: [],
    operations: ["encode", "decode"],
    parts: [],
    laws: ["encodesToJson", "decodesBack", "refusesForeign"],
    data: ["foreign"],
  },
  action: {
    level: "action",
    below: [],
    operations: ["act"],
    parts: [
      { field: "actor", level: "monoid", laws: [], ownCarrier: true },
      { field: "over", level: "magma", laws: [], optional: true },
    ],
    laws: ["actionClosed", "actionIdentity", "actionAssociative"],
  },
  sum: {
    level: "sum",
    below: [],
    operations: ["tagOf"],
    parts: [],
    laws: ["injectClosed", "tagReads", "projectInjects", "injectProjects"],
    data: ["cases"],
  },
  lens: {
    level: "lens",
    below: [],
    operations: ["get", "set"],
    parts: [],
    laws: ["setClosed", "getOfSet", "setOfGet", "setOfSet"],
    data: ["focus"],
  },
  functor: {
    level: "functor",
    below: [],
    operations: ["map"],
    parts: [],
    laws: ["mapIdentity", "mapComposition"],
    data: ["functions"],
  },
  monad: {
    level: "monad",
    below: ["functor"],
    operations: ["of", "flatMap"],
    parts: [],
    laws: ["unitLeft", "unitRight", "flatMapAssociative", "mapAgrees"],
    data: ["element", "arrows"],
  },
};

/** This function gives the level and each level below it, with no repeats. */
export const levelsBelow = (level: Level): readonly Level[] => [
  ...new Set<Level>([level, ...LEVELS[level].below.flatMap(levelsBelow)]),
];

/** This function gives the laws that are necessary at a level, with the laws of the levels below it. */
export const requiredLaws = (level: Level): readonly LawName[] => [
  ...new Set(levelsBelow(level).flatMap((entry) => LEVELS[entry].laws)),
];

/** This function gives a level and the levels below it. Each level comes after the levels that it is built on. */
const lowestFirst = (level: Level): readonly Level[] => [...new Set<Level>([...LEVELS[level].below.flatMap(lowestFirst), level])];

/** This function gives the names of the fields that hold the operations of a level. The lowest level comes first. */
export const operationFields = (level: Level): readonly string[] => [
  ...new Set(lowestFirst(level).flatMap((entry) => LEVELS[entry].operations)),
];

/** This function gives the parts of a level. A part of a higher level replaces the part of a lower level. */
export const partSpecifications = (level: Level): readonly PartSpecification[] => {
  const parts = new Map<string, PartSpecification>();
  for (const entry of levelsBelow(level).toReversed()) {
    for (const part of LEVELS[entry].parts) parts.set(part.field, part);
  }
  return [...parts.values()];
};

/** This function reads a field of a structure by the name that the table gives. */
export const fieldOf = (structure: AnyStructure, field: string): unknown => (structure as unknown as Record<string, unknown>)[field];

/** This function gives the parts of a structure, with their field names. An optional part that is absent is not in the list. */
export const partsOf = (structure: AnyStructure): readonly (readonly [string, AnyStructure])[] =>
  partSpecifications(structure.level)
    .filter((part) => part.optional !== true || fieldOf(structure, part.field) !== undefined)
    .map((part) => [part.field, fieldOf(structure, part.field) as AnyStructure]);

/** This function gives the input structures of a construction, with their roles. A plain structure has none. */
export const inputsOf = (structure: AnyStructure): readonly (readonly [string, AnyStructure])[] =>
  Object.entries(structure.construction?.inputs ?? {});
