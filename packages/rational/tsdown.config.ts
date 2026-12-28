import { defineConfig } from "tsdown";

// The build of the package for npm: one ES module and its declarations for each entry, in build/. The workspace uses the source.
export default defineConfig({
  entry: { index: "src/index.ts", structure: "src/structure.ts" },
  outDir: "build",
  format: "esm",
  platform: "neutral",
  fixedExtension: false,
  sourcemap: true,
  dts: true,
  publint: true,
});
