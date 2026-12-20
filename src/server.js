"use strict";

const { Server, ProtocolError, ProtocolErrorCode } = require("@modelcontextprotocol/server");
const { createMcpTools } = require("@lundproxy/cli/mcp");
const { version } = require("../package.json");

const local = new Set(["gateways", "cost"]);
const probes = new Set(["ip", "test", "doctor", "benchmark"]);

function createServer({ offline = false, env = process.env, measure } = {}) {
  const adapter = createMcpTools({ env, measure });
  // Keep the CLI's actual JSON Schemas and argument validator. No schema conversion
  // or permissive parsing of extra fields between tools/list and tools/call.
  const tools = adapter.listTools().tools
    .filter(({ name }) => local.has(name) || (!offline && probes.has(name)))
    .map(tool => ({
      ...tool,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: probes.has(tool.name)
      }
    }));
  const enabled = new Set(tools.map(tool => tool.name));
  const server = new Server(
    { name: "lundproxy", title: "LundProxy MCP", version },
    {
      capabilities: { tools: {} },
      instructions: offline
        ? "Offline mode: compare monthly costs or look up proxy gateways."
        : "Cost and gateway lookups are offline. Live diagnostics use the configured proxy, consume traffic and can reveal the exit IP. Never ask for credentials in chat."
    }
  );

  server.setRequestHandler("tools/list", () => ({ tools }));
  server.setRequestHandler("tools/call", async ({ params }, ctx) => {
    // Listing alone is not an access boundary: enforce the selected mode here too.
    if (!enabled.has(params.name)) {
      throw new ProtocolError(ProtocolErrorCode.InvalidParams, "Unknown or disabled LundProxy tool.");
    }
    const result = await adapter.callTool(
      { name: params.name, arguments: params.arguments },
      { signal: ctx.mcpReq.signal }
    );
    return server.projectCallToolResult(result, undefined);
  });
  return server;
}

module.exports = { createServer };
