/**
 * The tests of the stage that does the work. The dyadic stage gives the same signs as the adaptive stage, so a comparison of
 * signs does not see an adaptive stage that is off. These tests count the dyadic numbers that each call makes.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as C from "./corpus.test-helper.ts";
import type { Family } from "./corpus.test-helper.ts";
import * as dyadic from "./dyadic.ts";
import { inExpansionRange } from "./expansion.ts";
import { incircle, orient2d, orient2dExact } from "./index.ts";

vi.mock("./dyadic.ts", async (original) => {
  const module = await original<typeof import("./dyadic.ts")>();
  return { ...module, fromFloat: vi.fn(module.fromFloat) };
});

const made = (): number => vi.mocked(dyadic.fromFloat).mock.calls.length;
const inGuard = (p: readonly number[]): boolean => p.every(inExpansionRange);
beforeEach(() => void vi.mocked(dyadic.fromFloat).mockClear());

describe("the adaptive stage on the path of a caller", () => {
  it("is not the exact stage: the exact stage makes dyadic numbers", () => {
    orient2dExact(0, 0, 1, 1, 2, 2);
    expect(made()).toBe(6);
  });

  it.each(["random", "grid", "near", "ties"] as const)("decides each orientation of the family %s in its range", (family: Family) => {
    let exact = 0;
    for (const p of C.points(family, 1, C.orientInput)) if (inGuard(p) && orient2d(...p).stage === "exact") exact++;
    expect(made()).toBe(0);
    if (family !== "random") expect(exact).toBeGreaterThan(0);
  });

  it("decides most in-circle signs of the families near and ties", () => {
    let exact = 0;
    for (const family of ["near", "ties"] as const) for (const p of C.points(family, 2, C.incircleInput)) if (inGuard(p) && incircle(...p).stage === "exact") exact++;
    expect(exact).toBeGreaterThan(0);
    // Each exact in-circle sign over dyadic numbers makes 8 of them.
    expect(made() / 8).toBeLessThan(exact / 2);
  });
});
