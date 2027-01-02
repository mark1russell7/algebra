/**
 * The function that adds a verb to the expression kinds. Each verb of this package uses it, and so does a verb of
 * another package. The documents do not change.
 *
 * @packageDocumentation
 */
import { fail, ok } from "@mark1russell7/coeval";
import type { EvalInput, Kind, Machine, Result } from "@mark1russell7/coeval";
import * as Q from "@mark1russell7/rational";
import type { Rational } from "@mark1russell7/rational";
import { NO_CLAIM, runParts } from "./interval-evaluator.ts";
import { KINDS, PART_COUNTS } from "./shapes.ts";
import type { KindName, NodeData } from "./summary.ts";

/** The rules of a verb in its general form. A result of a node can be any value. */
export interface NodeRules<T> {
  /** The result of a number literal. */
  num(value: number): T;
  /** The result of a variable, from its name and the names of the context of coeval. */
  variable(name: string, names: Readonly<Record<string, unknown>>): Result<T>;
  /** The result of a node, from the results of its parts and its data. */
  node(kind: KindName, parts: readonly T[], data: NodeData): T;
}

/** This function gives the error of a node with a wrong count of parts, or `undefined`. */
function countFault(kind: KindName, count: number): string | undefined {
  const [least, most] = PART_COUNTS[kind];
  if (count >= least && count <= most) return undefined;
  const need = least === most ? `${least} part${least === 1 ? "" : "s"}` : `${least} parts or more`;
  return `${kind} needs ${need}, not ${count}.`;
}

/** This function gives the evaluator of one kind for a verb. */
function nodeEvaluator<T>(kind: KindName, rules: NodeRules<T>) {
  return (input: EvalInput): Result => {
    if (kind === "num") {
      const v = input.doc.value;
      return typeof v === "number" && Number.isFinite(v) ? ok(rules.num(v)) : fail("#VALUE!", "num needs a finite number.");
    }
    if (kind === "var") {
      const name = input.doc.value;
      return typeof name === "string" ? rules.variable(name, input.context.names) : fail("#VALUE!", "var needs a name.");
    }
    const fault = countFault(kind, input.parts.length);
    if (fault !== undefined) return fail("#VALUE!", fault);
    const parts: T[] = [];
    for (const part of input.parts) {
      const r = part.evaluate();
      if (!r.ok) return r;
      parts.push(r.value as T);
    }
    return ok(rules.node(kind, parts, (input.data ?? {}) as NodeData));
  };
}

/**
 * This function adds a verb in its general form to the expression kinds of a machine.
 *
 * @param machine - The machine.
 * @param verb - The name of the verb.
 * @param rules - The rules of the verb.
 * @returns The machine with the verb. Each other verb stays.
 */
export function withVerb<T>(machine: Machine, verb: string, rules: NodeRules<T>): Machine {
  const nameOf = (kind: KindName): string => `expression.${verb}.${kind}`;
  const kindOf = (name: KindName): Kind => {
    const kind = machine.world.kinds[name] as Kind;
    return { ...kind, verbs: { ...kind.verbs, [verb]: nameOf(name) }, verbEffects: { ...kind.verbEffects, [verb]: [] } };
  };
  return {
    ...machine,
    world: { ...machine.world, kinds: { ...machine.world.kinds, ...Object.fromEntries(KINDS.map((k) => [k, kindOf(k)])) } },
    evaluators: { ...machine.evaluators, ...Object.fromEntries(KINDS.map((k) => [nameOf(k), nodeEvaluator(k, rules)])) },
  };
}

/**
 * The rules of a verb with three results: a value, `null` for no real value, or `"no claim"`. A node with a part without
 * a real value has no real value, also when another part makes no claim. A node with a part that makes no claim makes no
 * claim. So the rule `node` gets only values.
 */
export interface VerbRules<T> {
  /** The value of a number literal, which is the exact binary value of its float. */
  readonly constant: (value: Rational) => T;
  /** The value of a variable. */
  readonly variable: (name: string) => T;
  /** The result of a node, from the values of its parts and its data. */
  readonly node: (kind: KindName, parts: readonly T[], data: NodeData) => T | null | typeof NO_CLAIM;
}

/**
 * This function adds a verb to the expression kinds of a machine. The documents do not change, and each other verb
 * stays.
 *
 * @param machine - The machine, for example `expressionMachine`.
 * @param verb - The name of the verb.
 * @param rules - The rules of the verb.
 * @returns The machine with the verb.
 */
export function addVerb<T>(machine: Machine, verb: string, rules: VerbRules<T>): Machine {
  return withVerb<T | null | typeof NO_CLAIM>(machine, verb, {
    num: (value) => rules.constant(Q.fromFloat(value)),
    variable: (name) => ok(rules.variable(name)),
    node: (kind, parts, data) => {
      const values = runParts(parts, (part) => part);
      return values === null || values === NO_CLAIM ? values : rules.node(kind, values as readonly T[], data);
    },
  });
}
