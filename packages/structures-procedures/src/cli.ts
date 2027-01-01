/// <reference types="node" />
/**
 * The command line of the procedures, with help and `--json`. Start it in this folder with
 * `pnpm cli structures checkPackage --library @@mark1russell7/integer`. The text `@@` gives one `@`, because a value that
 * starts with one `@` names a file.
 */
import { createProcedureCli } from "@procedures/cli-kit";
import manifest from "../package.json" with { type: "json" };
import { structuresRegistry } from "./module.ts";

const cli = createProcedureCli({ name: "structures", version: manifest.version, procedures: structuresRegistry() });
process.exitCode = await cli.run(process.argv.slice(2));
