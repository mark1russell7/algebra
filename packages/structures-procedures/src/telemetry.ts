/**
 * The telemetry of the procedures `structures.*`. Each call gives a span and a point of the duration. Each complete check
 * gives a log record, and each failed call gives an error record. The wrapper is `@procedures/client/observed`.
 *
 * The host registers the providers, for example with `@mark1russell7/otel-ts`. With no provider, each signal is a no-op.
 * No signal has the text of a problem. The result of the call has it.
 */
import { diagnostics, type Diagnostics } from "@mark1russell7/otel-ts/log";
import { createProcedureTelemetry, OBSERVED_DURATION_BUCKETS, type ProcedureTelemetry } from "@procedures/client/observed";

/** The name of the tracer, the meter and the logger of the procedures. */
export const STRUCTURES_SCOPE = "@procedures/structures";

/** The histogram of the duration of each call, in seconds. */
export const STRUCTURES_DURATION_METRIC = "structures.call.duration";

/** The name of the event of the log record of a failed call. */
export const STRUCTURES_FAILURE_EVENT = "structures.call.failure";

/** The attributes of a check, on its span and its log record. */
export const CHECK_ATTRIBUTES = {
  /** The npm name of the library. */
  library: "structures.library",
  /** The value is `true` when the library has no problem. */
  ok: "structures.ok",
  /** The count of the tested laws. */
  laws: "structures.law.count",
  /** The count of the examined tuples of all the laws. */
  cases: "structures.case.count",
  /** The count of the problems. */
  problems: "structures.problem.count",
} as const;

/** The telemetry wrapper of the procedures. */
export const telemetry: ProcedureTelemetry = createProcedureTelemetry({
  scope: STRUCTURES_SCOPE,
  durationMetric: STRUCTURES_DURATION_METRIC,
  durationDescription: "The duration of a call of a procedure structures.*",
  buckets: OBSERVED_DURATION_BUCKETS,
  failureEvent: STRUCTURES_FAILURE_EVENT,
  failureBody: (method, type) => `${method} failed: ${type}`,
  attributes: { "rpc.system.name": "procedures" },
});

/** The logger of the complete checks. */
export const records: Diagnostics = diagnostics(STRUCTURES_SCOPE);
