/** The type libraries of this repository, as the default list of the check. */
import integerManifest from "@mark1russell7/integer/package.json" with { type: "json" };
import * as integer from "@mark1russell7/integer/structure";
import intervalManifest from "@mark1russell7/interval/package.json" with { type: "json" };
import * as interval from "@mark1russell7/interval/structure";
import linearManifest from "@mark1russell7/linear/package.json" with { type: "json" };
import * as linear from "@mark1russell7/linear/structure";
import rationalManifest from "@mark1russell7/rational/package.json" with { type: "json" };
import * as rational from "@mark1russell7/rational/structure";
import type { PackageManifest, StructureEntry } from "@mark1russell7/structures/catalog";

/** A type library that a host gives to the check: its `package.json` and the module of its entry `/structure`. */
export interface TypeLibrary {
  readonly manifest: PackageManifest;
  /** The module of the entry. The check tells which parts are missing. */
  readonly entry: Partial<StructureEntry>;
}

/** The type libraries of this repository. */
export const TYPE_LIBRARIES: readonly TypeLibrary[] = [
  { manifest: integerManifest, entry: integer },
  { manifest: rationalManifest, entry: rational },
  { manifest: intervalManifest, entry: interval },
  { manifest: linearManifest, entry: linear },
];
