/** The import of this module registers the procedures in the global registry. */
import { PROCEDURE_REGISTRY, registerModules } from "@procedures/client";
import { structuresModule } from "./module.ts";

registerModules(PROCEDURE_REGISTRY, [structuresModule]);
