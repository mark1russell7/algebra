import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as bounds from "./bounds-entry.ts";
import { BOUND_RULES } from "./index.ts";

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string): string => readFileSync(join(PACKAGE, file), "utf8");

interface Manifest {
  readonly name: string;
  readonly version: string;
  readonly private?: boolean;
  readonly exports: Readonly<Record<string, string>>;
  readonly publishConfig: { readonly access: string; readonly exports: Readonly<Record<string, unknown>> };
  readonly dependencies: Readonly<Record<string, string>>;
}

const manifest = JSON.parse(read("package.json")) as Manifest;

describe("the entries of the package", () => {
  it("the entry /bounds has each rule that the code of emitTape can call", () => {
    expect(Object.keys(bounds).sort()).toEqual([...BOUND_RULES].sort());
  });

  it("the exports field names the two entries, for the source and for the build", () => {
    expect(manifest.exports).toEqual({ ".": "./src/index.ts", "./bounds": "./src/bounds-entry.ts", "./package.json": "./package.json" });
    expect(Object.keys(manifest.publishConfig.exports)).toEqual(Object.keys(manifest.exports));
  });

  it("a release can publish the package: it is public, its changelog has its version, and a changeset can name it", () => {
    expect(manifest.private).toBeUndefined();
    expect(manifest.publishConfig.access).toBe("public");
    expect(manifest.version).toMatch(/^0\.\d+\.\d+$/u);
    expect(read("CHANGELOG.md")).toContain(`\n## ${manifest.version}\n`);
    const { ignore } = JSON.parse(read("../../.changeset/config.json")) as { readonly ignore: readonly string[] };
    // A package in the list `ignore` gets no version, so a dependency in that list also stops the release.
    expect([manifest.name, ...Object.keys(manifest.dependencies)].filter((name) => ignore.includes(name))).toEqual([]);
  });

  it("no dependency is a private package of this repository, because npm does not have it", () => {
    expect(Object.keys(manifest.dependencies).filter((name) => name.startsWith("@algebra/"))).toEqual([]);
    // The build contains the code of the private package, and a failure to find it stops the build.
    expect(read("tsdown.config.ts")).toContain('alwaysBundle: ["@algebra/bigfloat"]');
    expect(read("tsdown.config.ts")).toContain("failOnWarn: true");
  });
});
