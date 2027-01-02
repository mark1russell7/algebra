import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { incircle as rpIncircle, orient2d as rpOrient2d } from "robust-predicates";
import { random } from "@mark1russell7/expression";
import {
  dyadic as D,
  INCIRCLE_BOUND,
  INCIRCLE_UNDERFLOW_TERM,
  incircle,
  incircleExact,
  incircleSign,
  ORIENT_BOUND,
  orient2d,
  orient2dExact,
  orient2dSign,
  classifySegments,
  UNDERFLOW_TERM,
} from "./index.ts";
import type { SegmentRelation, Sign } from "./index.ts";
import * as C from "./corpus.test-helper.ts";
import type { Eight, Family, Six } from "./corpus.test-helper.ts";

const sign = (x: number): Sign => (x > 0 ? 1 : x < 0 ? -1 : 0);

/** The agreement corpus: each family but `scale`, where the float stage of robust-predicates can underflow. */
const AGREEMENT: readonly Family[] = ["random", "grid", "near", "ties"];

/** The segment rule of this package, built on the orientation of robust-predicates. Its sign convention is the negative one. */
function rpSegment(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): SegmentRelation {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): Sign => sign(-rpOrient2d(px, py, qx, qy, rx, ry));
  const [o1, o2, o3, o4] = [o(ax, ay, bx, by, cx, cy), o(ax, ay, bx, by, dx, dy), o(cx, cy, dx, dy, ax, ay), o(cx, cy, dx, dy, bx, by)];
  if (o1 * o2 > 0 || o3 * o4 > 0) return "disjoint";
  if (o1 === 0 && o2 === 0 && o3 === 0 && o4 === 0) {
    // The four points are on one line: the order of the sorted ends gives the relation, with no function of this package.
    const order = (p: readonly number[], q: readonly number[]): number => Math.sign((p[0] as number) - (q[0] as number)) || Math.sign((p[1] as number) - (q[1] as number));
    const [lo1, hi1] = [[ax, ay], [bx, by]].sort(order) as [number[], number[]];
    const [lo2, hi2] = [[cx, cy], [dx, dy]].sort(order) as [number[], number[]];
    const common = order([lo1, lo2].sort(order)[1] as number[], [hi1, hi2].sort(order)[0] as number[]);
    return common < 0 ? "overlap" : common === 0 ? "touch" : "disjoint";
  }
  return o1 === 0 || o2 === 0 || o3 === 0 || o4 === 0 ? "touch" : "cross";
}

describe("the constants", () => {
  it("are the bounds of Shewchuk with a larger second term", () => {
    const u = 2 ** -53;
    expect(ORIENT_BOUND).toBeGreaterThan((3 + 16 * u) * u);
    expect(INCIRCLE_BOUND).toBeGreaterThan((10 + 96 * u) * u);
    expect(UNDERFLOW_TERM).toBe(32 * Number.MIN_VALUE);
  });

  it("keeps the product of the in-circle filter normal, because a subnormal product is slow", () => {
    expect(INCIRCLE_UNDERFLOW_TERM).toBe(2 ** -1022);
  });

  it("has the value of the literal of the in-circle filter on each side of the line", () => {
    const at = (t: number): ReturnType<typeof incircle> => incircle(0, 0, 2 * t, 0, 0, 2 * t, t, t);
    expect(at(2 ** -240)).toEqual({ sign: 1, stage: "filter" });
    expect(at(2 ** -260)).toEqual({ sign: 1, stage: "exact" });
  });
});

describe("orient2d", () => {
  it("gives the counterclockwise sign of Shewchuk", () => {
    expect(orient2d(0, 0, 1, 0, 0, 1)).toEqual({ sign: 1, stage: "filter" });
    expect(orient2d(0, 0, 0, 1, 1, 0)).toEqual({ sign: -1, stage: "filter" });
    expect(orient2d(0, 0, 1, 1, 2, 2)).toEqual({ sign: 0, stage: "exact" });
    expect(orient2d(1, 2, 1, 2, 5, 7)).toEqual({ sign: 0, stage: "filter" });
    expect(orient2d(0, 3, 1, 3, 9, 3)).toEqual({ sign: 0, stage: "filter" });
  });

  it("decides the classic near-diagonal points of 0.5 exactly", () => {
    const x = 0.5 + 2 ** -53;
    expect(orient2d(x, 0.5, 12, 12, 24, 24)).toEqual({ sign: orientOracle6([x, 0.5, 12, 12, 24, 24]), stage: "exact" });
  });

  it("decides the subnormal points that underflow the float products", () => {
    // Each product is below 2^-1075 and rounds to 0, but the exact sign is not 0.
    const t = 2 ** -540;
    expect(orient2d(0, 0, t, 0, 0, t).sign).toBe(1);
    expect(orient2d(0, 0, t, 0, 0, t).stage).toBe("exact");
    expect(orient2dSign(0, 0, Number.MIN_VALUE, 0, 0, Number.MIN_VALUE)).toBe(1);
  });

  it("refuses an input that is not finite", () => {
    expect(() => orient2d(Number.NaN, 0, 1, 0, 0, 1)).toThrow(RangeError);
    expect(() => orient2d(Infinity, 0, 1, 0, 0, 1)).toThrow(RangeError);
    expect(() => orient2dSign(1, 2, 1, 2, Infinity, 7)).toThrow(RangeError);
  });

  it("names the input that is not finite", () => {
    for (const [index, name] of ["ax", "ay", "bx", "by", "cx", "cy"].entries()) {
      const p: Six = [0, 0, 1, 0, 0, 1];
      p[index] = Number.NaN;
      for (const f of [orient2d, orient2dExact]) expect(() => f(...p)).toThrow(`A predicate needs finite inputs, and ${name} is NaN.`);
    }
    for (const [index, name] of ["ax", "ay", "bx", "by", "cx", "cy", "dx", "dy"].entries()) {
      const p: Eight = [0, 0, 2, 0, 0, 2, 1, 1];
      p[index] = -Infinity;
      for (const f of [incircle, incircleExact, classifySegments]) expect(() => f(...p)).toThrow(`A predicate needs finite inputs, and ${name} is -Infinity.`);
    }
  });

  it.each(C.FAMILIES)("gives the exact sign of the rational oracle on the family %s", (family) => {
    let exact = 0;
    for (const p of C.points(family, 1, C.orientInput)) {
      const r = orient2d(...p);
      expect(r.sign, `orient2d(${p.join(", ")})`).toBe(orientOracle6(p));
      expect(orient2dSign(...p)).toBe(r.sign);
      expect(orient2dExact(...p)).toBe(r.sign);
      if (r.stage === "exact") exact++;
    }
    console.log(`orient2d ${family}: ${C.RUNS - exact} of ${C.RUNS} decided by the filter`);
  });

  it.each(AGREEMENT)("agrees with robust-predicates on the family %s", (family) => {
    for (const p of C.points(family, 1, C.orientInput)) expect(orient2dSign(...p), `orient2d(${p.join(", ")})`).toBe(sign(-rpOrient2d(...p)));
  });
});

const orientOracle6 = (p: Six): Sign => C.orientOracle(...p);

describe("incircle", () => {
  it("gives the sign of Shewchuk: positive inside a counterclockwise circle", () => {
    expect(incircle(0, 0, 2, 0, 0, 2, 1, 1)).toEqual({ sign: 1, stage: "filter" });
    expect(incircle(0, 0, 2, 0, 0, 2, 5, 5)).toEqual({ sign: -1, stage: "filter" });
    expect(incircle(0, 0, 0, 2, 2, 0, 1, 1).sign).toBe(-1);
    expect(incircle(0, 0, 1, 0, 1, 1, 0, 1)).toEqual({ sign: 0, stage: "exact" });
  });

  it("refuses an input that is not finite", () => {
    expect(() => incircle(0, 0, 2, 0, 0, 2, Number.NaN, 1)).toThrow(RangeError);
    expect(() => incircleSign(0, 0, 2, 0, 0, -Infinity, 1, 1)).toThrow(RangeError);
    // Two points repeat, so the sign is 0 for each finite d. The infinite d comes first.
    expect(() => incircle(1, 2, 1, 2, 3, 4, Infinity, 7)).toThrow(RangeError);
  });

  it.each(C.FAMILIES)("gives the exact sign of the rational oracle on the family %s", (family) => {
    let exact = 0;
    for (const p of C.points(family, 2, C.incircleInput)) {
      const r = incircle(...p);
      expect(r.sign, `incircle(${p.join(", ")})`).toBe(C.incircleOracle(...p));
      expect(incircleSign(...p)).toBe(r.sign);
      expect(incircleExact(...p)).toBe(r.sign);
      if (r.stage === "exact") exact++;
    }
    console.log(`incircle ${family}: ${C.RUNS - exact} of ${C.RUNS} decided by the filter`);
  });

  it.each(AGREEMENT)("agrees with robust-predicates on the family %s", (family) => {
    for (const p of C.points(family, 2, C.incircleInput)) expect(incircleSign(...p), `incircle(${p.join(", ")})`).toBe(sign(rpIncircle(...p)));
  });
});

describe("classifySegments", () => {
  const rel = (...p: Eight): string => {
    const r = classifySegments(...p);
    return `${r.relation}${r.collinear ? " collinear" : ""}`;
  };

  it("gives the touch and the collinear cases as explicit answers", () => {
    expect(rel(0, 0, 2, 2, 0, 2, 2, 0)).toBe("cross");
    expect(rel(0, 0, 2, 0, 1, 0, 1, 5)).toBe("touch");
    expect(rel(0, 0, 2, 0, 2, 0, 3, 3)).toBe("touch");
    expect(rel(0, 0, 2, 0, 3, 0, 3, 3)).toBe("disjoint");
    expect(rel(0, 0, 2, 0, 1, 0, 3, 0)).toBe("overlap collinear");
    expect(rel(0, 0, 2, 0, 2, 0, 3, 0)).toBe("touch collinear");
    expect(rel(0, 0, 2, 0, 3, 0, 4, 0)).toBe("disjoint collinear");
    expect(rel(1, 1, 1, 1, 0, 0, 2, 2)).toBe("touch collinear");
    expect(rel(1, 1, 1, 1, 1, 1, 1, 1)).toBe("touch collinear");
    expect(rel(1, 1, 1, 1, 0, 0, 2, 0)).toBe("disjoint");
    expect(classifySegments(0, 0, 2, 2, 0, 2, 2, 0).stage).toBe("filter");
  });

  it.each(C.FAMILIES)("gives the relation of the rational oracle on the family %s", (family) => {
    let exact = 0;
    const seen = new Set<string>();
    for (const p of C.points(family, 3, C.segmentInput)) {
      const r = classifySegments(...p);
      const o = C.segmentOracle(...p);
      expect({ relation: r.relation, collinear: r.collinear }, `classifySegments(${p.join(", ")})`).toEqual(o);
      seen.add(r.relation);
      if (r.stage === "exact") exact++;
    }
    console.log(`classifySegments ${family}: ${C.RUNS - exact} of ${C.RUNS} decided by the filter, relations ${[...seen].sort().join(", ")}`);
  });

  it.each(C.FAMILIES)("gives the stage of the orientations that it needs on the family %s", (family) => {
    for (const p of C.points(family, 3, C.segmentInput)) {
      const [ax, ay, bx, by, cx, cy, dx, dy] = p;
      const first = [orient2d(ax, ay, bx, by, cx, cy), orient2d(ax, ay, bx, by, dx, dy)] as const;
      const second = [orient2d(cx, cy, dx, dy, ax, ay), orient2d(cx, cy, dx, dy, bx, by)];
      const needed = first[0].sign * first[1].sign > 0 ? first : [...first, ...second];
      expect(classifySegments(...p).stage, `classifySegments(${p.join(", ")})`).toBe(needed.some((r) => r.stage === "exact") ? "exact" : "filter");
    }
  });

  it("gives the stage exact for one exact orientation in each of the four positions", () => {
    // The end at (0.5, 0.5) is on the line through (0, 0) and (1, 1), and no filter decides it. The other signs are not near 0.
    const line = [0, 0, 1, 1] as const;
    const others: [number, number, number, number][] = [
      [0.5, 0.5, 3, 0],
      [3, 0, 0.5, 0.5],
    ];
    for (const other of others) {
      expect(classifySegments(...line, ...other)).toEqual({ relation: "touch", collinear: false, stage: "exact" });
      expect(classifySegments(...other, ...line)).toEqual({ relation: "touch", collinear: false, stage: "exact" });
    }
  });

  it.each(AGREEMENT)("agrees with the same rule on robust-predicates on the family %s", (family) => {
    for (const p of C.points(family, 3, C.segmentInput)) expect(classifySegments(...p).relation, `segment(${p.join(", ")})`).toBe(rpSegment(...p));
  });
});

describe("the real records of the A13 census", () => {
  // The site keeps the records in packages/site/data/near-misses.json.
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../site/data/near-misses.json");
  const records = (JSON.parse(fs.readFileSync(file, "utf8")) as { records: C.NearMiss[] }).records;
  const v = (x: unknown): [number, number] => x as [number, number];
  const KINDS: readonly C.NearMiss["predicate"][] = ["segmentPair", "segmentBox", "pointSide"];

  // One fixed record of each kind, from the census run 41943849500 of the highways dump run 41647717024 (lines 84350,
  // 10 and 7422196). The monthly study selects the records of the file again, and a new census can have no record of a
  // kind: highways now calls the exact orientation of this package for its segment crossings. These records keep each
  // kind under test.
  const PINNED: readonly C.NearMiss[] = [
    {
      fn: "geom.segmentsCross",
      predicate: "segmentPair",
      input: { a: [55.9876242377924, 173.598000519594], b: [69, 184.75], c: [52.513525345190686, 150.06887620151872], d: [59, 194] },
      exactAnswer: true,
    },
    {
      fn: "geom.segmentHitsBox",
      predicate: "segmentBox",
      input: { a: [1632.7272727272727, 3116], b: [822.1818181818181, 5345], box: { x: 1094, y: 4485, w: 34, h: 19 }, eps: 0 },
      exactAnswer: true,
    },
    {
      fn: "physics.outOf",
      predicate: "pointSide",
      input: { p: [350, 315], a: [583.3333333333334, 90], b: [116.66666666666666, 540] },
      exactAnswer: 1,
    },
  ];

  /** This function checks that the predicates of this package give the exact answer of the census for the record. */
  function checkExact(r: C.NearMiss): void {
    if (r.predicate === "segmentPair") {
      const [a, b, c, d] = [v(r.input["a"]), v(r.input["b"]), v(r.input["c"]), v(r.input["d"])];
      const s = classifySegments(...a, ...b, ...c, ...d);
      // geom.segmentsCross and routes.segmentsCrossInside are proper crossings: a touch is not a crossing.
      expect(s.relation === "cross", `${r.fn} ${JSON.stringify(r.input)}`).toBe(r.exactAnswer);
      expect(s).toEqual({ ...C.segmentOracle(...a, ...b, ...c, ...d), stage: s.stage });
    } else if (r.predicate === "pointSide") {
      const [p, a, b] = [v(r.input["p"]), v(r.input["a"]), v(r.input["b"])];
      // physics.outOf gives 1 for a positive sign and -1 for a zero or a negative sign.
      const s = orient2dSign(...a, ...b, ...p);
      expect(s > 0 ? 1 : -1).toBe(r.exactAnswer);
      expect(s).toBe(C.orientOracle(...a, ...b, ...p));
    } else {
      // The segment-box records: the orientation of the segment against each corner of the box.
      const [a, b] = [v(r.input["a"]), v(r.input["b"])];
      const box = r.input["box"] as { x: number; y: number; w: number; h: number };
      for (const [x, y] of [
        [box.x, box.y],
        [box.x + box.w, box.y],
        [box.x, box.y + box.h],
        [box.x + box.w, box.y + box.h],
      ] as const) {
        expect(orient2dSign(...a, ...b, x, y)).toBe(C.orientOracle(...a, ...b, x, y));
      }
    }
  }

  // The monthly study selects the records again (packages/site/src/study.ts), so the test checks the kinds and not a count.
  it("are segment pairs, segment-box tests or point sides, with one record at least", () => {
    expect(records.length).toBeGreaterThan(0);
    for (const r of records) expect(KINDS, `${r.fn} ${JSON.stringify(r.input)}`).toContain(r.predicate);
  });

  it("get the exact answer of the census", () => {
    for (const r of records) checkExact(r);
  });

  it("keep one fixed record of each kind, with the exact answer of the census", () => {
    expect(PINNED.map((r) => r.predicate)).toEqual(KINDS);
    for (const r of PINNED) checkExact(r);
  });
});

describe("the share that the filter decides", () => {
  const COUNT = 100_000;
  it.each([
    ["orient2d", (rnd: () => number) => orient2d(...C.orientInput("random", rnd)).stage],
    ["incircle", (rnd: () => number) => incircle(...C.incircleInput("random", rnd)).stage],
    ["classifySegments", (rnd: () => number) => classifySegments(...C.segmentInput("random", rnd)).stage],
  ] as const)("is at least 0.999 of %s on 100 000 random points", (name, stage) => {
    const rnd = random(2026);
    let filter = 0;
    for (let i = 0; i < COUNT; i++) if (stage(rnd) === "filter") filter++;
    console.log(`filter share ${name} random: ${filter} of ${COUNT} = ${(filter / COUNT).toFixed(6)}`);
    expect(filter / COUNT).toBeGreaterThanOrEqual(0.999);
  });
});

describe("the dyadic numbers", () => {
  it("are the exact values of the floats", () => {
    expect(D.fromFloat(5e-324)).toEqual({ m: 1n, e: -1074 });
    expect(D.sign(D.sub(D.fromFloat(0.1), D.fromFloat(0.1)))).toBe(0);
    expect(() => D.fromFloat(Infinity)).toThrow(RangeError);
  });

  it("have a sum with 0 that is the other number, with its own exponent", () => {
    const [zero, x] = [D.fromFloat(0), D.fromFloat(3)];
    expect(D.add(zero, x)).toBe(x);
    expect(D.add(x, zero)).toBe(x);
    expect(D.sub(zero, x)).toEqual(D.neg(x));
  });

  it("are between the two infinite bounds", () => {
    for (const x of [Number.MAX_VALUE, 0, -Number.MAX_VALUE]) {
      expect(D.compareBound(Infinity, D.fromFloat(x))).toBe(1);
      expect(D.compareBound(-Infinity, D.fromFloat(x))).toBe(-1);
      expect(D.compareBound(x, D.fromFloat(x))).toBe(0);
    }
  });
});

describe("the results", () => {
  it("are frozen constants, so a caller cannot change the result of another caller", () => {
    const inputs: C.Six[] = [
      [0, 0, 1, 0, 0, 1],
      [0, 0, 1, 1, 2, 2],
    ];
    for (const p of inputs) {
      expect(Object.isFrozen(orient2d(...p))).toBe(true);
      expect(orient2d(...p)).toBe(orient2d(...p));
    }
    for (const p of C.points("ties", 3, C.segmentInput)) expect(Object.isFrozen(classifySegments(...p))).toBe(true);
  });
});

describe("robust-predicates on the family scale", () => {
  it("gives wrong signs where its float stage underflows or overflows, and this package does not", () => {
    let orientWrong = 0;
    let incircleWrong = 0;
    for (const p of C.points("scale", 1, C.orientInput)) if (sign(-rpOrient2d(...p)) !== C.orientOracle(...p)) orientWrong++;
    for (const p of C.points("scale", 2, C.incircleInput)) if (sign(rpIncircle(...p)) !== C.incircleOracle(...p)) incircleWrong++;
    console.log(`robust-predicates wrong on the family scale: orient2d ${orientWrong} of ${C.RUNS}, incircle ${incircleWrong} of ${C.RUNS}`);
    expect(orientWrong).toBeGreaterThan(0);
    expect(incircleWrong).toBeGreaterThan(0);
  });
});
