/**
 * The generic runner of the laws. It tests each claimed law of a structure and of its parts, on seeded samples. A
 * small finite carrier gets each tuple. The runner has no special case for an instance.
 *
 * @packageDocumentation
 */
import { deriveSeed, random } from "@mark1russell7/rigor-generators";
import type { Random } from "@mark1russell7/rigor-generators";
import { LAWS } from "./laws.ts";
import { inputsOf, partsOf } from "./levels.ts";
import type { AnyStructure, LawName, LawSource } from "./structure.ts";

export type { LawSource } from "./structure.ts";

/** The default count of samples of a law. */
export const DEFAULT_SAMPLES = 500;

/** The default seed of a run. */
export const DEFAULT_SEED = 1;

/** The options of a run. */
export interface RunOptions {
  /** The seed of the run. The same seed gives the same tuples on each platform. The default is `DEFAULT_SEED`. */
  readonly seed?: number;
  /** The count of samples of a law. The default is `DEFAULT_SAMPLES`. */
  readonly samples?: number;
}

/** The result of one claimed law of one structure. The law names of the catalog are the default. */
export interface LawReport<Name extends string = LawName> {
  /** The name of the structure, then the field of each part, separated by `/`. */
  readonly path: string;
  readonly law: Name;
  readonly arity: number;
  /** The seed of the tuples of this law. */
  readonly seed: number;
  /** The count of tuples that the runner examined. */
  readonly cases: number;
  /** `true` when the tuples were each tuple of the carrier. */
  readonly exhaustive: boolean;
  /** The first tuple that fails, as text. It is `null` when each tuple passes. */
  readonly failure: readonly string[] | null;
}

/** This function gives all tuples with one value of each list, in lexicographic order. */
export function* allTuples<T>(lists: readonly (readonly T[])[]): Generator<readonly T[]> {
  const [first, ...rest] = lists;
  if (first === undefined) {
    yield [];
    return;
  }
  for (const head of first) {
    for (const tail of allTuples(rest)) yield [head, ...tail];
  }
}

/** This function gives `samples` seeded tuples with one value of each source. */
function* sampledTuples<T>(sources: readonly LawSource<T>[], samples: number, draw: Random): Generator<readonly T[]> {
  for (let i = 0; i < samples; i += 1) yield sources.map((source) => source.sample(draw));
}

/**
 * This function tests one law at one tuple. It answers `false` when the check throws too: a claimed law must hold at
 * each tuple of the carrier.
 *
 * @param structure - A structure at the level of the law, or above it.
 * @param name - The name of the law.
 * @param values - The values. Their count is the arity of the law.
 */
export const holdsAt = (structure: AnyStructure, name: LawName, values: readonly unknown[]): boolean => {
  const check = LAWS[name].check as unknown as (structure: AnyStructure, values: readonly unknown[]) => boolean;
  try {
    return check(structure, values);
  } catch {
    return false;
  }
};

/** One law to test on tuples of values. */
export interface LawCheck<T, Name extends string> {
  /** The name of the structure, then the field of each part, separated by `/`. */
  readonly path: string;
  readonly law: Name;
  readonly arity: number;
  /** The source of each argument. One source is the source of all arguments, and a list has one source for each argument. */
  readonly source: LawSource<T> | readonly LawSource<T>[];
  /** This function tells if the law holds at one tuple. A throw is a failure. */
  readonly holds: (values: readonly T[]) => boolean;
}

/**
 * This function tests one law on tuples of values. Small finite sources get each tuple, and other sources get
 * seeded samples. The seed of the law comes from the seed of the run, the path and the name of the law.
 *
 * @param check - The law.
 * @param options - The seed and the count of samples.
 * @returns The report of the law.
 */
export const checkLaw = <T, Name extends string>(check: LawCheck<T, Name>, options: RunOptions = {}): LawReport<Name> => {
  const { path, law, arity } = check;
  const sources = "sample" in check.source ? Array.from({ length: arity }, () => check.source as LawSource<T>) : check.source;
  const samples = options.samples ?? DEFAULT_SAMPLES;
  const seed = deriveSeed(options.seed ?? DEFAULT_SEED, `${path}/${law}`);
  const lists = sources.flatMap((source) => (source.elements === undefined ? [] : [source.elements]));
  const exhaustive = arity === 0 || (lists.length === sources.length && lists.reduce((count, list) => count * list.length, 1) <= samples);
  const tuples = exhaustive ? allTuples(lists) : sampledTuples(sources, samples, random(seed));
  let cases = 0;
  for (const values of tuples) {
    cases += 1;
    let holds: boolean;
    try {
      holds = check.holds(values);
    } catch {
      holds = false;
    }
    if (!holds) return { path, law, arity, seed, cases, exhaustive, failure: values.map((value, i) => (sources[i] as LawSource<T>).show(value)) };
  }
  return { path, law, arity, seed, cases, exhaustive, failure: null };
};

const checkOne = (structure: AnyStructure, path: string, name: LawName, options: Required<RunOptions>): LawReport => {
  const { arity, sources } = LAWS[name];
  const source = sources === undefined ? structure.carrier : (sources as (structure: AnyStructure) => readonly LawSource<unknown>[])(structure);
  return checkLaw({ path, law: name, arity, source, holds: (values) => holdsAt(structure, name, values) }, options);
};

/**
 * This function tests each law that a structure claims, and each law that its parts and its inputs claim. A quotient
 * can pass its own laws on its representatives when its subset is not an ideal. The test of the input finds this.
 *
 * @param structure - The structure.
 * @param options - The seed and the count of samples.
 * @returns One report for each claim of the structure, of its parts and of its inputs.
 */
export const checkClaims = (structure: AnyStructure, options: RunOptions = {}): readonly LawReport[] => {
  const settled = { seed: options.seed ?? DEFAULT_SEED, samples: options.samples ?? DEFAULT_SAMPLES };
  const walk = (current: AnyStructure, path: string): readonly LawReport[] => [
    ...(Object.keys(current.claims) as LawName[]).map((name) => checkOne(current, path, name, settled)),
    ...[...partsOf(current), ...inputsOf(current)].flatMap(([field, part]) => walk(part, `${path}/${field}`)),
  ];
  return walk(structure, structure.name);
};
