/**
 * The equality of values by their parts, and the test of plain JSON.
 *
 * @packageDocumentation
 */

/**
 * This function compares two values by their parts. Arrays and plain objects are equal when their parts are equal.
 * Other values are equal by `Object.is`.
 *
 * @param a - The first value.
 * @param b - The second value.
 * @returns `true` when the values are equal.
 */
export const structuralEquals = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => structuralEquals(value, b[i]));
  if (isPlain(a) && isPlain(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && structuralEquals(a[key], b[key]));
  }
  return false;
};

/** This function tells if a value is a plain object: its prototype is `Object.prototype` or `null`. */
export const isPlain = (value: unknown): value is Readonly<Record<string, unknown>> => {
  if (typeof value !== "object" || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/** This function gives the value that a reader gets: the value goes to the text of JSON and back. */
export const throughJson = (value: unknown): unknown => {
  const text = JSON.stringify(value) as string | undefined;
  return text === undefined ? undefined : JSON.parse(text);
};

/** This function gives the text of a value for a report: JSON, with bigints as text. */
export const showValue = (value: unknown): string =>
  typeof value === "string" ? JSON.stringify(value) : (JSON.stringify(value, (_key, part: unknown) => (typeof part === "bigint" ? `${part}n` : part)) ?? String(value));
