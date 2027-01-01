import { defineConfig } from "tsdown";

// The build of the package for npm: one ES module and its declarations for each entry, in build/. The workspace uses the source.
// The private package @algebra/bigfloat is a dev dependency, so the build contains its code and its types. That
// package has only the field `main`, which the neutral platform does not read by default. An import that the build cannot
// resolve is a warning, and `failOnWarn` makes it an error: without that, the npm package imports a package that npm does not have.
export default defineConfig({
  entry: { index: "src/index.ts", bounds: "src/bounds-entry.ts" },
  outDir: "build",
  format: "esm",
  platform: "neutral",
  fixedExtension: false,
  sourcemap: true,
  dts: true,
  deps: { alwaysBundle: ["@algebra/bigfloat"] },
  inputOptions: { resolve: { mainFields: ["module", "main"] } },
  failOnWarn: true,
  publint: true,
});
