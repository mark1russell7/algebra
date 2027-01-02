import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { MAX_DIGITS, ONE, ZERO, isRational, rational, toString } from "./index.ts";
import { INTEGER_TO_RATIONAL, INTEGER_TO_RATIONAL_ORDER, NONZERO_RATIONALS, RATIONALS, RATIONAL_LATTICE, RATIONAL_ORDER, RATIONAL_TEXT } from "./structure.ts";

const decode = RATIONAL_TEXT.decode.apply;

describe("the maps from the integers", () => {
  it.each([INTEGER_TO_RATIONAL, INTEGER_TO_RATIONAL_ORDER])("have a way back for an integer only: $name", ({ map, back }) => {
    for (const a of [0n, 1n, -7n, 2n ** 80n]) expect(back.apply(map.apply(a))).toBe(a);
    for (const a of [rational(1n, 2n), rational(-7n, 3n)]) expect(back.apply(a)).toBeUndefined();
  });

  it("share one map, and the order and the lattice share one test", () => {
    expect(INTEGER_TO_RATIONAL_ORDER.map).toBe(INTEGER_TO_RATIONAL.map);
    expect(RATIONAL_LATTICE.leq).toBe(RATIONAL_ORDER.leq);
  });
});

describe("the samplers", () => {
  it("give rationals in lowest terms, with fractions, large values, zeros and both signs", () => {
    const draw = random(31);
    const values = Array.from({ length: 500 }, () => RATIONALS.sample(draw));
    expect(values.every(isRational)).toBe(true);
    expect(values.some(({ n, d }) => n !== 0n && d > 1n)).toBe(true);
    expect(values.some(({ d }) => d > 2n ** 20n)).toBe(true);
    expect(values.some(({ n }) => n < -(2n ** 20n))).toBe(true);
    expect(values.some(({ n }) => n === 0n)).toBe(true);
    expect(Array.from({ length: 500 }, () => NONZERO_RATIONALS.sample(draw)).every(({ n }) => n !== 0n)).toBe(true);
  });
});

describe("the text of a rational", () => {
  it("reads each text of toString, and refuses each other text", () => {
    for (const a of [ZERO, ONE, rational(-3n, 2n), rational(10n ** 40n, 7n)]) expect(decode(toString(a))).toEqual({ tag: "ok", value: a });
    for (const text of [...RATIONAL_TEXT.foreign, "1e2"]) expect(decode(text), String(text)).toMatchObject({ tag: "err" });
  });

  it("refuses a part with more digits than the limit", () => {
    const long = "7".repeat(MAX_DIGITS);
    expect(decode(long)).toMatchObject({ tag: "ok" });
    for (const text of [`${long}7`, `1/${long}7`]) {
      expect(decode(text)).toEqual({ tag: "err", error: expect.stringContaining(`more than ${MAX_DIGITS} digits`) as string });
    }
  });
});
