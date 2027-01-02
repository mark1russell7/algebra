/**
 * One cheap walk over a value from outside or a document: its free variables, its count of nodes and its depth. The
 * schema uses it to refuse a deep document, and each compilation uses it to order the variables.
 *
 * @packageDocumentation
 */

/**
 * The deepest nesting of a document: the count of steps from the root to the deepest leaf. It is the limit of coeval.
 * A deeper document gives the error `#DEPTH!`.
 */
export const DEPTH_LIMIT = 1000;

/** The result of `survey`. */
export interface Survey {
  /** The names of the variables, sorted, each one time. */
  readonly free: readonly string[];
  /** The count of the nodes. A node that two parents share counts two times, as it does in a summary. */
  readonly nodes: number;
  /** The depth of the deepest node. The walk stops at `DEPTH_LIMIT + 1`, so a cycle has an end. */
  readonly depth: number;
}

const isRecord = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === "object" && v !== null;

/** This function gives the values that can be parts of a node. It accepts a value with a wrong shape. */
function partsOf(node: Readonly<Record<string, unknown>>): readonly unknown[] {
  const value = node["value"];
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return [];
  return "type" in value ? [value] : Object.values(value);
}

/**
 * This function walks a value level by level. It uses no recursion, so a deep value does not end the stack. It visits a
 * shared node one time for each level, so the cost stays linear in the size of the value for each level.
 *
 * @param doc - A document, or a value of any shape.
 * @returns The free variables, the count of the nodes and the depth.
 */
export function survey(doc: unknown): Survey {
  const free = new Set<string>();
  let nodes = 0;
  let depth = 0;
  let level = new Map<Readonly<Record<string, unknown>>, number>(isRecord(doc) ? [[doc, 1]] : []);
  for (;;) {
    const next = new Map<Readonly<Record<string, unknown>>, number>();
    for (const [node, count] of level) {
      nodes += count;
      if (node["type"] === "var" && typeof node["value"] === "string") free.add(node["value"]);
      for (const part of partsOf(node)) if (isRecord(part)) next.set(part, (next.get(part) ?? 0) + count);
    }
    if (next.size === 0 || depth > DEPTH_LIMIT) return { free: [...free].sort(), nodes, depth };
    level = next;
    depth++;
  }
}
