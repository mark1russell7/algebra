import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SOURCE = dirname(fileURLToPath(import.meta.url));
const PACKAGE = resolve(SOURCE, "..");

/** The specifiers of each `import` and `export ... from` of a source text, the type imports too. */
const specifiersIn = (text: string): readonly string[] =>
  [...text.matchAll(/^\s*(?:import|export)\b[^'"]*?\sfrom\s+["']([^"']+)["']/gmu), ...text.matchAll(/^\s*import\s+["']([^"']+)["']/gmu)].map(
    (match) => match[1] as string,
  );

/** A source text with no `import type` and no `export type ... from`: the build removes them, so they load nothing. */
const withoutTypes = (text: string): string => text.replace(/^\s*(?:import|export)\s+type\b[^'"]*?\sfrom\s+["'][^"']+["']/gmu, "");

/** The source files that an entry reaches, and the bare specifiers that they import. With `runtime`, the type imports do not count. */
const graphOf = (entry: string, runtime = false): { readonly files: readonly string[]; readonly bare: readonly string[] } => {
  const files = new Set<string>();
  const bare = new Set<string>();
  const visit = (file: string): void => {
    if (files.has(file)) return;
    files.add(file);
    const text = readFileSync(file, "utf8");
    for (const specifier of specifiersIn(runtime ? withoutTypes(text) : text)) {
      if (specifier.startsWith(".")) visit(resolve(dirname(file), specifier));
      else bare.add(specifier);
    }
  };
  visit(join(SOURCE, entry));
  return { files: [...files].map((file) => relative(PACKAGE, file).replaceAll("\\", "/")).sort(), bare: [...bare].sort() };
};

describe("the entries of the package", () => {
  it("the core entry imports no package, and only the files of src/core", () => {
    const { files, bare } = graphOf("index.ts");
    expect(bare).toEqual([]);
    expect(files).toEqual(["src/core/helpers.ts", "src/core/instances.ts", "src/core/interfaces.ts", "src/index.ts"]);
  });

  it("the law entry loads only rigor-generators, and takes only the type Decoded from integer", () => {
    expect(graphOf("laws-entry.ts", true).bare).toEqual(["@mark1russell7/rigor-generators"]);
    expect(graphOf("laws-entry.ts").bare).toEqual(["@mark1russell7/integer/structure", "@mark1russell7/rigor-generators"]);
  });

  it("the catalog entry imports only integer, rational and rigor-generators", () => {
    expect(graphOf("catalog-entry.ts").bare).toEqual(["@mark1russell7/integer/structure", "@mark1russell7/rational", "@mark1russell7/rational/structure", "@mark1russell7/rigor-generators"]);
  });

  it("the exports field names the three entries, for the source and for the build", () => {
    const manifest = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8")) as {
      readonly exports: Readonly<Record<string, string>>;
      readonly publishConfig: { readonly exports: Readonly<Record<string, unknown>> };
    };
    expect(manifest.exports).toEqual({
      ".": "./src/index.ts",
      "./laws": "./src/laws-entry.ts",
      "./catalog": "./src/catalog-entry.ts",
      "./package.json": "./package.json",
    });
    expect(Object.keys(manifest.publishConfig.exports)).toEqual(Object.keys(manifest.exports));
  });

  it("a release can publish the package: it is public, its changelog has its version, and a changeset can name it", () => {
    const manifest = JSON.parse(readFileSync(join(PACKAGE, "package.json"), "utf8")) as {
      readonly name: string;
      readonly version: string;
      readonly private?: boolean;
      readonly publishConfig: { readonly access: string };
      readonly dependencies: Readonly<Record<string, string>>;
    };
    expect(manifest.private).toBeUndefined();
    expect(manifest.publishConfig.access).toBe("public");
    expect(manifest.version).toMatch(/^0\.\d+\.\d+$/u);
    expect(readFileSync(join(PACKAGE, "CHANGELOG.md"), "utf8")).toContain(`\n## ${manifest.version}\n`);

    const { ignore } = JSON.parse(readFileSync(join(PACKAGE, "../../.changeset/config.json"), "utf8")) as { readonly ignore: readonly string[] };
    // A package in the list `ignore` gets no version, so a dependency in that list also stops the release.
    expect([manifest.name, ...Object.keys(manifest.dependencies)].filter((name) => ignore.includes(name))).toEqual([]);
  });

  it("the planted import of a package in the core is found", () => {
    const planted = 'import {\n  random,\n} from "@mark1russell7/rigor-generators";\nimport type { X } from "./x.ts";\nexport { y } from "./y.ts";\nimport "side-effect";\n';
    expect(specifiersIn(planted)).toEqual(["@mark1russell7/rigor-generators", "./x.ts", "./y.ts", "side-effect"]);
  });
});
