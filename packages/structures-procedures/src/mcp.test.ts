import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { checkPackage } from "@mark1russell7/structures/catalog";
import { expect, it } from "vitest";
import { TYPE_LIBRARIES } from "./index.ts";

/** This function starts the MCP entry, sends one request at a time, and gives the result of each request. */
async function session(requests: readonly { method: string; params: object }[]): Promise<{ results: unknown[]; code: unknown }> {
  const server = spawn(process.execPath, ["src/mcp.ts"], { cwd: new URL("..", import.meta.url), stdio: ["pipe", "pipe", "inherit"] });
  const exit = once(server, "exit");
  const lines = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
  const send = (message: object): boolean => server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  const results: unknown[] = [];
  try {
    for (const [id, request] of requests.entries()) {
      send({ id, ...request });
      for (;;) {
        const line = await lines.next();
        if (line.done === true) throw new Error(`The server stopped before the reply of ${request.method}.`);
        const reply = JSON.parse(line.value) as { id?: number; result?: unknown };
        if (reply.id !== id) continue;
        results.push(reply.result);
        break;
      }
      if (id === 0) send({ method: "notifications/initialized" });
    }
    server.stdin.end();
    const [code] = (await exit) as [unknown];
    return { results, code };
  } finally {
    server.kill();
  }
}

it("is a tool of the MCP server", async () => {
  const { manifest, entry } = TYPE_LIBRARIES[0]!;
  const { results, code } = await session([
    { method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0.0.0" } } },
    { method: "tools/list", params: {} },
    { method: "tools/call", params: { name: "structures.checkPackage", arguments: { library: manifest.name, samples: 20 } } },
  ]);
  const report = checkPackage(manifest, entry, { samples: 20 });
  expect(results[1]).toMatchObject({ tools: expect.arrayContaining([expect.objectContaining({ name: "structures.checkPackage" })]) });
  expect(results[2]).toMatchObject({ structuredContent: JSON.parse(JSON.stringify(report)) });
  expect(code).toBe(0);
}, 30_000);
