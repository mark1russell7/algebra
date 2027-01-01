/** `@procedures/structures`: the check of a type library as a procedure. The import registers nothing. */
export { TYPE_LIBRARIES, type TypeLibrary } from "./libraries.ts";
export { CHECK_PACKAGE_PATH, createStructuresModule, MAX_SAMPLES, structuresModule, structuresRegistry, type CheckPackageInput } from "./module.ts";
export { CHECK_ATTRIBUTES, STRUCTURES_DURATION_METRIC, STRUCTURES_FAILURE_EVENT, STRUCTURES_SCOPE } from "./telemetry.ts";
