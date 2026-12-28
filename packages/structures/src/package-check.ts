/**
 * The form of a type library, and its check. A type library gives its domains and their structures as data, in the
 * list `TYPES` of its entry `/structure`. The check tests the form, each claim and each refutation.
 *
 * @packageDocumentation
 */
import { conforms } from "./conforms.ts";
import { partsOf } from "./levels.ts";
import { checkClaims, checkLaw, holdsAt } from "./runner.ts";
import type { LawReport, RunOptions } from "./runner.ts";
import type { AnyStructure, Carrier, Codec, StructureMap } from "./structure.ts";

/** One type of a library: its domain, its codecs, its structures and its maps to and from other types. */
export interface TypeForm<T> {
  /** The name of the type in TypeScript, for example `"Rational"`. */
  readonly name: string;
  readonly domain: Carrier<T>;
  /** The ways to JSON and back. A type has at least one, on its domain. */
  readonly codecs: readonly Codec<T>[];
  /** The structures of the type. At least one has the domain as its carrier. A structure can also have a subset as its carrier. */
  readonly structures: readonly AnyStructure[];
  readonly maps: readonly StructureMap<any, any>[];
}

/** The contents that the entry `/structure` of a library must have. The entry can have other exports too. */
export interface StructureEntry {
  readonly TYPES: readonly TypeForm<any>[];
}

/** The fields of a `package.json` that the check reads. */
export interface PackageManifest {
  readonly name: string;
  readonly exports?: unknown;
  readonly publishConfig?: { readonly exports?: unknown };
}

/** The laws of a domain. The check tests them before the structures. */
export type DomainLaw = "sampleIsMember" | "equalsItself" | "showAgrees";

/** The result of the check of a library. */
export interface PackageReport {
  readonly name: string;
  /** Each problem as text. The library passes when the list is empty. */
  readonly problems: readonly string[];
  /** One report for each tested law. */
  readonly reports: readonly LawReport<string>[];
}

/** The path of the entry in the field `exports`. */
export const STRUCTURE_ENTRY = "./structure";

const hasEntry = (exports: unknown): boolean => typeof exports === "object" && exports !== null && Object.hasOwn(exports, STRUCTURE_ENTRY);

const manifestProblems = (manifest: PackageManifest): readonly string[] => {
  const published = manifest.publishConfig?.exports;
  return [
    ...(hasEntry(manifest.exports) ? [] : [`the field exports has no ${STRUCTURE_ENTRY}`]),
    ...(published === undefined || hasEntry(published) ? [] : [`the field publishConfig.exports has no ${STRUCTURE_ENTRY}`]),
  ];
};

const domainReports = (type: TypeForm<unknown>, options: RunOptions): readonly LawReport<string>[] => {
  const { domain } = type;
  const test = (law: DomainLaw, arity: number, holds: (values: readonly unknown[]) => boolean): LawReport<string> =>
    checkLaw({ path: `${type.name}/domain`, law, arity, source: domain, holds }, options);
  return [
    test("sampleIsMember", 1, ([a]) => domain.contains(a)),
    test("equalsItself", 1, ([a]) => domain.equals(a, a)),
    // The text of a value tells it from each other value, so a report of a failure is sure.
    test("showAgrees", 2, ([a, b]) => domain.equals(a, b) === (domain.show(a) === domain.show(b))),
  ];
};

/** This function gives each refutation that does not fail its law, in a structure and in its parts. */
const refutationProblems = (structure: AnyStructure, path: string): readonly string[] => [
  ...(structure.refuted ?? []).filter((entry) => holdsAt(structure, entry.law, entry.arguments)).map((entry) => `${path}: the refutation of ${entry.law} holds`),
  ...partsOf(structure).flatMap(([field, part]) => refutationProblems(part, `${path}/${field}`)),
];

const LISTS = ["codecs", "structures", "maps"] as const;

/** This function gives the kind of a value for the text of a problem: `null` and a list are not an object. */
const kindOf = (value: unknown): string => (value === null ? "null" : Array.isArray(value) ? "a list" : typeof value === "object" ? "an object" : `a ${typeof value}`);

/** This function gives each field with a wrong kind of value. An entry can come from JavaScript, so a type is no proof. */
const kindProblems = (type: TypeForm<unknown>): readonly string[] => {
  if (kindOf(type) !== "an object") return [`an entry of TYPES is ${kindOf(type)}, not an object`];
  const missing = (["name", "domain", ...LISTS] as const).filter((field) => ((type[field] as unknown) ?? null) === null);
  if (missing.length > 0) return [`the type ${type.name ?? "with no name"} has no ${missing.join(", no ")}`];
  const wrong = (path: string, value: unknown, kind: string): readonly string[] => (kindOf(value) === kind ? [] : [`${path} is ${kindOf(value)}, not ${kind}`]);
  return [
    ...wrong("the name of a type", type.name, "a string"),
    ...wrong(`${type.name}: domain`, type.domain, "an object"),
    ...LISTS.flatMap((field) => {
      const list: unknown = type[field];
      return Array.isArray(list) ? list.flatMap((entry: unknown, at) => wrong(`${type.name}: ${field}[${at}]`, entry, "an object")) : wrong(`${type.name}: ${field}`, list, "a list");
    }),
  ];
};

const formProblems = (type: TypeForm<unknown>): readonly string[] => {
  const kinds = kindProblems(type);
  if (kinds.length > 0) return kinds;
  const isMap = ({ level }: AnyStructure): boolean => level === "structure-map" || level === "homomorphism";
  return [
    ...(type.codecs.some((codec) => codec.level === "codec" && codec.carrier === type.domain) ? [] : [`${type.name}: no codec has the domain as its carrier`]),
    ...(type.structures.some((structure) => structure.carrier === type.domain) ? [] : [`${type.name}: no structure has the domain as its carrier`]),
    ...type.codecs.filter((codec) => codec.level !== "codec").map((codec) => `${type.name}: ${codec.name} is not a codec`),
    ...type.maps.filter((map) => !isMap(map)).map((map) => `${type.name}: ${map.name} is not a map`),
  ];
};

const failureText = (report: LawReport<string>): string =>
  `${report.path}: ${report.law} fails (seed ${report.seed}, case ${report.cases}) at ${(report.failure ?? []).join(", ")}`;

/**
 * This function checks a type library. The entry `/structure` must be in the exports, and each type must have the form.
 * Each structure must agree with the table of the levels. Each claimed law must hold, and each refutation must fail its law.
 * The laws of the codecs send each value to the text of JSON and back.
 *
 * @param manifest - The contents of the `package.json` of the library.
 * @param entry - The module of its entry `/structure`.
 * @param options - The seed and the count of samples of the law tests.
 * @returns The problems, and one report for each tested law.
 */
export const checkPackage = (manifest: PackageManifest, entry: Partial<StructureEntry>, options: RunOptions = {}): PackageReport => {
  const problems: string[] = [...manifestProblems(manifest)];
  const reports: LawReport<string>[] = [];
  const types = Array.isArray(entry.TYPES) ? (entry.TYPES as readonly TypeForm<unknown>[]) : [];
  if (types.length === 0) problems.push(`the entry ${STRUCTURE_ENTRY} exports no type in TYPES`);
  for (const type of types) {
    const form = formProblems(type);
    problems.push(...form);
    if (form.length > 0) continue;
    reports.push(...domainReports(type, options));
    for (const structure of [...type.codecs, ...type.structures, ...type.maps] as readonly AnyStructure[]) {
      const shape = conforms(structure);
      problems.push(...shape);
      // The runner reads the parts and the laws of the table. A structure that does not agree with it has no test.
      if (shape.length > 0) continue;
      problems.push(...refutationProblems(structure, structure.name));
      reports.push(...checkClaims(structure, options));
    }
  }
  problems.push(...reports.filter((report) => report.failure !== null).map(failureText));
  return { name: manifest.name, problems, reports };
};

/**
 * This function throws when a type library has a problem. The test of a library gives it the result of `checkPackage`.
 *
 * @param report - The result of the check.
 * @throws Error with each problem.
 */
export const assertPackage = (report: PackageReport): void => {
  if (report.problems.length === 0) return;
  throw new Error(`${report.name} has ${report.problems.length} problem(s):\n${report.problems.join("\n")}`);
};
