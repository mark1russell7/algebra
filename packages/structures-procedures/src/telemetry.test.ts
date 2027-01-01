/**
 * The tests of the telemetry: the span, the metric and the log record of each call, and the context of the caller on each
 * transport. The context is the one of otel-ts, as in a service.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { MessageChannel } from "node:worker_threads";
import { contextValue, defineContextKeys, withContext, withInternalCall } from "@mark1russell7/otel-ts/context";
import { startNodeContext, type NodeContext } from "@mark1russell7/otel-ts/node/context";
import { captureTelemetry } from "@mark1russell7/rigor-testkit/otel";
import { formatPropagationReport, localTransport, propagationGate, type PropagationTransport } from "@mark1russell7/rigor-testkit/propagation";
import { SpanKind, SpanStatusCode } from "@opentelemetry/api";
import { LoggerProvider, SimpleLogRecordProcessor } from "@opentelemetry/sdk-logs";
import { createDenyListAttributesProcessor, MeterProvider } from "@opentelemetry/sdk-metrics";
import { SimpleSpanProcessor } from "@opentelemetry/sdk-trace";
import { Client, createRegistry, type Interceptor, LocalTransport, pathToMethod, PortTransport, ProcedureServer, tracingInterceptor } from "@procedures/client";
import { HttpTransport } from "@procedures/client/client";
import { procedureHandler } from "@procedures/client/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BROKEN, PRIVATE_TEXT, WRONG } from "../test/support.ts";
import { CHECK_ATTRIBUTES, CHECK_PACKAGE_PATH, createStructuresModule, STRUCTURES_DURATION_METRIC, STRUCTURES_FAILURE_EVENT, STRUCTURES_SCOPE, TYPE_LIBRARIES } from "./index.ts";

const KEY = "request.id";
const TOKEN = "gate-token";
const NAME = CHECK_PACKAGE_PATH.join(".");
const INTEGER = "@mark1russell7/integer";

const capture = captureTelemetry({ sdk: "external" });
const registry = createRegistry(createStructuresModule([...TYPE_LIBRARIES, WRONG, BROKEN]));
const channel = new MessageChannel();
const cleanups: (() => Promise<unknown> | unknown)[] = [];
const clients = new Map<string, Client>();
let service: NodeContext | undefined;

/** The handler of the gate for the call in progress. It runs in the host, at the place where the procedure runs. */
let handler: (() => Promise<void>) | undefined;
const gateInterceptor: Interceptor = async (_invocation, next) => {
  await handler?.();
  return next();
};

const check = (library: string, transport = "local"): Promise<unknown> => clients.get(transport)!.call(pathToMethod([...CHECK_PACKAGE_PATH]), { library, samples: 50 });
const ownSpan = async () => (await capture.spans()).find((span) => span.instrumentationScope.name === STRUCTURES_SCOPE);
const ownRecords = async () => (await capture.logRecords()).filter((record) => record.instrumentationScope.name === STRUCTURES_SCOPE);
const ownPoints = async () => (await capture.metricPoints()).filter((point) => point.name === STRUCTURES_DURATION_METRIC);

beforeAll(async () => {
  defineContextKeys({ [KEY]: { cardinality: "high", propagate: "internal" } });
  service = startNodeContext({
    env: {},
    spanProcessors: [new SimpleSpanProcessor({ exporter: capture.spanExporter })],
    // The view is the one of a service: it removes a key of high cardinality from each metric.
    meterProvider: (resource) => new MeterProvider({ resource, readers: [capture.metricReader], views: [{ instrumentName: "*", attributesProcessors: [createDenyListAttributesProcessor([KEY])] }] }),
    loggerProvider: (resource) => new LoggerProvider({ resource, processors: [new SimpleLogRecordProcessor({ exporter: capture.logExporter })] }),
  });
  // A caller with the token of the server is trusted, so its baggage comes in.
  const server = new ProcedureServer({ registry, token: TOKEN, interceptors: [tracingInterceptor({ onSpan: () => {} }), gateInterceptor] });
  server.registerFromRegistry();
  const answer = procedureHandler(server);
  const http = createServer((request, response) => {
    if (!answer(request, response)) response.writeHead(404).end();
  });
  await server.start();
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const worker = new PortTransport(channel.port1, { serve: server });
  clients.set("local", new Client({ transport: new LocalTransport({ registry }), throwOnError: true }));
  clients.set("port", new Client({ transport: new PortTransport(channel.port2), throwOnError: true }));
  clients.set("http", new Client({ transport: new HttpTransport({ baseUrl: `http://127.0.0.1:${(http.address() as AddressInfo).port}/api`, defaultHeaders: { Authorization: `Bearer ${TOKEN}` } }), throwOnError: true }));
  cleanups.push(
    () => worker.close(),
    () => server.stop(),
    () => http.closeAllConnections(),
    () => new Promise((resolve) => http.close(resolve)),
    () => channel.port1.close(),
  );
});

afterAll(async () => {
  for (const close of cleanups) await close();
  await service?.shutdown();
});

beforeEach(() => capture.reset());

describe("the telemetry of a check", () => {
  it("gives a span inside the span of the call, with the library and the counts", async () => {
    await check(INTEGER);
    const span = await ownSpan();
    expect(span?.name).toBe(NAME);
    expect(span?.attributes).toMatchObject({ "rpc.method": NAME, [CHECK_ATTRIBUTES.library]: INTEGER, [CHECK_ATTRIBUTES.ok]: true, [CHECK_ATTRIBUTES.problems]: 0 });
    expect(span?.attributes[CHECK_ATTRIBUTES.laws]).toBeGreaterThan(0);
    expect(span?.attributes[CHECK_ATTRIBUTES.cases]).toBeGreaterThan(0);
    const caller = (await capture.spans()).find(({ kind }) => kind === SpanKind.CLIENT);
    expect(span?.parentSpanContext?.spanId).toBe(caller?.spanContext().spanId);
  });

  it("gives one point of the duration, with no name of a library", async () => {
    await check(INTEGER);
    expect((await ownPoints()).map(({ attributes }) => attributes)).toEqual([{ "rpc.system.name": "procedures", "rpc.method": NAME }]);
  });

  it.each([
    [INTEGER, "INFO", "the type library passes its check", true],
    ["wrong", "WARN", "the type library has problems", false],
  ])("gives one log record in the trace of the span: %s", async (library, severity, body, ok) => {
    await check(library);
    const [record, ...rest] = await ownRecords();
    expect(rest).toEqual([]);
    expect([record?.severityText, record?.body]).toEqual([severity, body]);
    expect(record?.attributes).toMatchObject({ [CHECK_ATTRIBUTES.library]: library, [CHECK_ATTRIBUTES.ok]: ok });
    expect(record?.spanContext?.spanId).toBe((await ownSpan())?.spanContext().spanId);
  });

  it("marks a failed call on the span, the metric and an error record, with no text of the error", async () => {
    await expect(check("broken")).rejects.toThrow();
    const span = await ownSpan();
    expect(span?.status).toEqual({ code: SpanStatusCode.ERROR, message: "RangeError" });
    expect(span?.attributes).toMatchObject({ "error.type": "RangeError", [CHECK_ATTRIBUTES.library]: "broken" });
    expect((await ownPoints()).map(({ attributes }) => attributes["error.type"])).toEqual(["RangeError"]);
    const records = await ownRecords();
    expect(records.map(({ severityText, eventName }) => [severityText, eventName])).toEqual([["ERROR", STRUCTURES_FAILURE_EVENT]]);
    expect(JSON.stringify([span?.attributes, span?.events, records.map(({ body, attributes }) => [body, attributes])])).not.toContain(PRIVATE_TEXT);
  });
});

describe("the context of the caller", () => {
  const REMOTE = ["port", "http"];

  it("passes the propagation gate on each transport", async () => {
    const transports = REMOTE.map((name): PropagationTransport => ({
      name,
      call: async (run) => {
        handler = run;
        try {
          await check(INTEGER, name);
        } finally {
          handler = undefined;
        }
      },
    }));
    const report = await propagationGate({
      key: KEY,
      transports: [localTransport(withInternalCall), ...transports],
      capture,
      withValue: (key, value, fn) => withContext({ [key]: value }, fn),
      readValue: (key) => contextValue(key),
    });
    expect(report.ok, formatPropagationReport(report)).toBe(true);
    expect(report.lines).toHaveLength(REMOTE.length + 1);
  });

  it.each(REMOTE)("goes to the span and the log record of the check: %s", async (name) => {
    await withContext({ [KEY]: "request-7" }, () => check(INTEGER, name));
    const caller = (await capture.spans()).find(({ kind }) => kind === SpanKind.CLIENT);
    const span = await ownSpan();
    expect(span?.spanContext().traceId).toBe(caller?.spanContext().traceId);
    expect(span?.attributes[KEY]).toBe("request-7");
    const [record] = await ownRecords();
    expect(record?.spanContext?.traceId).toBe(caller?.spanContext().traceId);
    expect(record?.attributes[KEY]).toBe("request-7");
  });
});
