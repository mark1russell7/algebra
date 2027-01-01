import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Decoded as IntegerDecoded } from "@mark1russell7/integer/structure";
import type { Result } from "@mark1russell7/optional";
import { checkPackage, type Decoded, type PackageReport } from "@mark1russell7/structures/catalog";
import { Client, createRegistry, LocalTransport, pathToMethod, PROCEDURE_REGISTRY } from "@procedures/client";
import { describe, expect, expectTypeOf, it } from "vitest";
import { WRONG } from "../test/support.ts";
import { CHECK_PACKAGE_PATH, createStructuresModule, MAX_SAMPLES, TYPE_LIBRARIES } from "./index.ts";

const client = new Client({ transport: new LocalTransport({ registry: createRegistry(createStructuresModule([...TYPE_LIBRARIES, WRONG])) }), throwOnError: true });
const check = (input: object): Promise<PackageReport> => client.call(pathToMethod([...CHECK_PACKAGE_PATH]), input);

describe("structures.checkPackage", () => {
  it.each(TYPE_LIBRARIES)("gives the report of checkPackage, and $manifest.name passes", async ({ manifest, entry }) => {
    const report = await check({ library: manifest.name });
    expect(report).toEqual(checkPackage(manifest, entry));
    expect(report.problems).toEqual([]);
    expect(report.reports.length).toBeGreaterThan(0);
  });

  it("gives the problems of a library with a wrong operation", async () => {
    const { problems } = await check({ library: "wrong" });
    expect(problems.join("\n")).toContain("commutative fails");
  });

  it("uses the seed and the count of samples of the call", async () => {
    const { manifest, entry } = TYPE_LIBRARIES[0]!;
    const report = await check({ library: manifest.name, seed: 7, samples: 20 });
    expect(report).toEqual(checkPackage(manifest, entry, { seed: 7, samples: 20 }));
    expect(Math.max(...report.reports.map(({ cases }) => cases))).toBe(20);
  });

  it.each([{ library: "unknown" }, {}, { library: "wrong", samples: 0 }, { library: "wrong", samples: MAX_SAMPLES + 1 }, { library: "wrong", seed: -1 }, { library: "wrong", sample: 3 }])("refuses the input %j", async (input) => {
    await expect(check(input)).rejects.toThrow();
  });

  it("refuses two libraries with one name", () => {
    expect(() => createStructuresModule([WRONG, WRONG])).toThrow("the same name");
  });

  it("is in the global registry only after the import of ./register", async () => {
    expect(PROCEDURE_REGISTRY.get([...CHECK_PACKAGE_PATH])).toBeUndefined();
    await import("./register.ts");
    expect(PROCEDURE_REGISTRY.get([...CHECK_PACKAGE_PATH])).toBeDefined();
  });

  it("is a command of the command line", async () => {
    const args = ["src/cli.ts", "structures", "checkPackage", "--library", "@@mark1russell7/integer", "--samples", "5", "--json"];
    const { stdout } = await promisify(execFile)(process.execPath, args, { cwd: new URL("..", import.meta.url) });
    expect(stdout).toContain('"problems"');
  }, 30_000);
});

describe("Decoded", () => {
  it("is one type, and it has the form of Result", () => {
    expectTypeOf<Decoded<bigint>>().toEqualTypeOf<IntegerDecoded<bigint>>();
    expectTypeOf<Decoded<bigint>>().toEqualTypeOf<Result<bigint, string>>();
  });
});
