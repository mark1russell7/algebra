/// <reference types="node" />
/**
 * The MCP server of the procedures on standard input and output: each procedure is a tool. Start it with `pnpm mcp`, or
 * give an MCP client the command `node src/mcp.ts` in this folder.
 */
import { createMcpHost } from "@procedures/mcp-server";
import { structuresRegistry } from "./module.ts";

const host = createMcpHost({ registry: structuresRegistry(), faces: { stdio: true } });
await host.start();
await host.closed;
