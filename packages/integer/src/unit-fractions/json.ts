// The JSON form of a cover, a problem and a ledger scope. JSON has no bigint, so each integer is a decimal text. The
// writer gives a fixed order of keys, so the same cover gives the same bytes at each run.
//
// Each reader gets a field with `?.` and checks the type of that field. So a value that is not an object fails at its
// first field, and the reader needs no check of the object. The command line of this entry runs with no install, so
// this entry imports no package.
import type { ClassCover, ClassFamily } from "./cover.ts";
import type { LedgerScope } from "./ledger.ts";
import type { IntegerPolynomial } from "./polynomial.ts";
import type { Triple, UnitFractionProblem } from "./triple.ts";

/** The name of the JSON format of a cover. */
export const COVER_FORMAT = "unit-fractions-cover/1";

const INTEGER = /^-?(0|[1-9][0-9]*)$/;

/** This function reads an integer from a safe JSON number or a decimal text. It throws a `TypeError` for other values. */
export function readInteger(value: unknown, name: string): bigint {
  if (typeof value === "number" && Number.isSafeInteger(value)) return BigInt(value);
  if (typeof value === "string" && INTEGER.test(value)) return BigInt(value);
  throw new TypeError(`The field ${name} is not an integer.`);
}

/** The fields of a JSON value that can be an object. A field of another value is `undefined`, or fails its check. */
type Fields = Readonly<Partial<Record<string, unknown>>> | null | undefined;

function readList(value: unknown, name: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new TypeError(`The field ${name} is not a list.`);
  return value;
}

/** This function reads a problem from the fields `numerator`, `least` and `distinct` of a JSON object. */
export function readProblem(value: unknown): UnitFractionProblem {
  const record = value as Fields;
  if (typeof record?.["distinct"] !== "boolean") throw new TypeError("The field distinct is not true or false.");
  const numerator = readInteger(record?.["numerator"], "numerator");
  if (numerator < 1n) throw new TypeError("The field numerator is not a positive integer.");
  return { numerator, least: readInteger(record?.["least"], "least"), distinct: record["distinct"] };
}

/** This function reads a modulus. It throws a `TypeError` when the modulus is not a positive integer. */
export function readModulus(value: unknown): bigint {
  const modulus = readInteger(value, "modulus");
  if (modulus < 1n) throw new TypeError("The field modulus is not a positive integer.");
  return modulus;
}

/** This function reads a ledger scope from the fields of a problem, `modulus`, `open` and `last`. */
export function readScope(value: unknown): LedgerScope {
  const record = value as Fields;
  const open = readList(record?.["open"], "open").map((r, i) => readInteger(r, `open[${String(i)}]`));
  return { problem: readProblem(record), modulus: readModulus(record?.["modulus"]), open, last: readInteger(record?.["last"], "last") };
}

const texts = (p: IntegerPolynomial): string[] => p.map(String);

/** This function gives the JSON text of a cover, with a fixed order of keys and no line break. */
export function coverToJson(cover: ClassCover): string {
  return JSON.stringify({
    format: COVER_FORMAT,
    numerator: String(cover.problem.numerator),
    least: String(cover.problem.least),
    distinct: cover.problem.distinct,
    modulus: String(cover.modulus),
    limit: cover.limit,
    open: cover.open.map(String),
    families: cover.families.map((f) => ({
      residue: String(f.residue),
      rule: f.rule,
      x: texts(f.x),
      y: texts(f.y),
      z: texts(f.z),
      shift: String(f.shift),
      small: f.small.map((t) => t.map(String)),
    })),
  });
}

function readPolynomial(value: unknown, name: string): IntegerPolynomial {
  return readList(value, name).map((c, i) => readInteger(c, `${name}[${String(i)}]`));
}

function readTriple(value: unknown, name: string): Triple {
  const list = readList(value, name);
  if (list.length !== 3) throw new TypeError(`The field ${name} is not three integers.`);
  return [readInteger(list[0], `${name}[0]`), readInteger(list[1], `${name}[1]`), readInteger(list[2], `${name}[2]`)];
}

function readFamily(value: unknown, name: string): ClassFamily {
  const record = value as Fields;
  if (typeof record?.["rule"] !== "string") throw new TypeError(`The field ${name}.rule is not a text.`);
  return {
    residue: readInteger(record?.["residue"], `${name}.residue`),
    rule: record["rule"],
    x: readPolynomial(record?.["x"], `${name}.x`),
    y: readPolynomial(record?.["y"], `${name}.y`),
    z: readPolynomial(record?.["z"], `${name}.z`),
    shift: readInteger(record?.["shift"], `${name}.shift`),
    small: readList(record?.["small"], `${name}.small`).map((t, i) => readTriple(t, `${name}.small[${String(i)}]`)),
  };
}

/** This function reads the JSON text of a cover. It throws a `TypeError` when the text is not a cover. */
export function coverFromJson(text: string): ClassCover {
  const record = JSON.parse(text) as Fields;
  if (record?.["format"] !== COVER_FORMAT) throw new TypeError(`The field format is not ${COVER_FORMAT}.`);
  const limit = record["limit"];
  if (typeof limit !== "number" || !Number.isSafeInteger(limit)) throw new TypeError("The field limit is not an integer.");
  return {
    problem: readProblem(record),
    modulus: readModulus(record?.["modulus"]),
    limit,
    families: readList(record?.["families"], "families").map((f, i) => readFamily(f, `families[${String(i)}]`)),
    open: readList(record?.["open"], "open").map((r, i) => readInteger(r, `open[${String(i)}]`)),
  };
}
