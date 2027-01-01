/**
 * The procedure `structures.checkPackage`: the check of a type library as one typed call. A type library has functions, and
 * JSON has no functions. So the host gives the libraries to the module, and a call names one of them.
 * The import of this file registers nothing.
 */
import { checkPackage, DEFAULT_SAMPLES, DEFAULT_SEED, type PackageReport } from "@mark1russell7/structures/catalog";
import { createProcedure, createRegistry, definePackage, PURE_EFFECTS, type ProcedureModule, type ProcedureRegistry } from "@procedures/client";
import * as z from "zod";
import { TYPE_LIBRARIES, type TypeLibrary } from "./libraries.ts";
import { CHECK_ATTRIBUTES, records, telemetry } from "./telemetry.ts";

/** The path of the procedure of the check. */
export const CHECK_PACKAGE_PATH: readonly ["structures", "checkPackage"] = ["structures", "checkPackage"];

/** The highest count of samples of a law in one call. The check holds the thread, so a call has a limit. */
export const MAX_SAMPLES = 10_000;

/** The highest seed: the seeds are integers of 32 bits with no sign. */
const MAX_SEED = 2 ** 32 - 1;

/** The input of `structures.checkPackage`. */
export interface CheckPackageInput {
  /** The npm name of a library of the host. */
  readonly library: string;
  /** The seed of the law tests. The same seed gives the same samples. */
  readonly seed?: number | undefined;
  /** The count of samples of each law. */
  readonly samples?: number | undefined;
}

const outputSchema: z.ZodType<PackageReport> = z.object({
  name: z.string().describe("The npm name of the library"),
  problems: z.array(z.string()).describe("Each problem as text. The library passes when the list is empty"),
  reports: z
    .array(
      z.object({
        path: z.string().describe("The name of the structure, then the field of each part"),
        law: z.string().describe("The name of the law"),
        arity: z.number().describe("The count of values in one tuple"),
        seed: z.number().describe("The seed of the tuples of this law"),
        cases: z.number().describe("The count of the examined tuples"),
        exhaustive: z.boolean().describe("True when the test examined each tuple of the carrier"),
        failure: z.array(z.string()).nullable().describe("The first tuple that fails, as text, or null"),
      }),
    )
    .describe("One report for each tested law"),
});

/** This function gives the libraries by name. Two libraries with one name are an error of the host. */
function byName(libraries: readonly TypeLibrary[]): ReadonlyMap<string, TypeLibrary> {
  const names = new Map(libraries.map((library) => [library.manifest.name, library]));
  if (names.size !== libraries.length) throw new Error("structures: two type libraries have the same name");
  return names;
}

/**
 * This function makes the module of the procedures for a list of type libraries.
 *
 * @param libraries - The libraries that a call can name. The default is the list of this repository.
 * @returns The module. Give it to `createRegistry` or to a server.
 */
export function createStructuresModule(libraries: readonly TypeLibrary[] = TYPE_LIBRARIES): ProcedureModule {
  const known = byName(libraries);
  const inputSchema: z.ZodType<CheckPackageInput> = z.strictObject({
    library: z.enum([...known.keys()]).describe("The npm name of the type library"),
    seed: z.int().min(0).max(MAX_SEED).optional().describe(`The seed of the law tests. The default is ${DEFAULT_SEED}`),
    samples: z.int().min(1).max(MAX_SAMPLES).optional().describe(`The count of samples of each law. The default is ${DEFAULT_SAMPLES}`),
  });
  const check = ({ library, seed = DEFAULT_SEED, samples = DEFAULT_SAMPLES }: CheckPackageInput): Promise<PackageReport> =>
    telemetry.observed(CHECK_PACKAGE_PATH.join("."), (note) => {
      note({ [CHECK_ATTRIBUTES.library]: library });
      // The input schema lets in only the names of the map.
      const { manifest, entry } = known.get(library)!;
      const report = checkPackage(manifest, entry, { seed, samples });
      const counts = {
        [CHECK_ATTRIBUTES.ok]: report.problems.length === 0,
        [CHECK_ATTRIBUTES.laws]: report.reports.length,
        [CHECK_ATTRIBUTES.cases]: report.reports.reduce((sum, { cases }) => sum + cases, 0),
        [CHECK_ATTRIBUTES.problems]: report.problems.length,
      };
      note(counts);
      const attributes = { [CHECK_ATTRIBUTES.library]: library, ...counts };
      if (report.problems.length === 0) records.info("the type library passes its check", attributes);
      else records.warn("the type library has problems", attributes);
      return report;
    });
  return definePackage("@procedures/structures", [
    createProcedure()
      .path([...CHECK_PACKAGE_PATH])
      .input(inputSchema)
      .output(outputSchema)
      .meta({ description: "Check a type library: the form of its entry /structure, each law that it claims and each law that it refutes", output: "json", effects: PURE_EFFECTS })
      .handler(check)
      .build(),
  ]).module;
}

/** The module with the type libraries of this repository. */
export const structuresModule: ProcedureModule = createStructuresModule();

/** This function gives a new registry with the procedures of this package. */
export function structuresRegistry(): ProcedureRegistry {
  return createRegistry(structuresModule);
}
