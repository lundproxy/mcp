"use strict";

const assert = require("node:assert/strict");
const { Client } = require("@modelcontextprotocol/client");
const { StdioClientTransport } = require("@modelcontextprotocol/client/stdio");
const { version } = require("../package.json");

async function main() {
  const client = new Client({ name: "catalog-check", version });
  const transport = new StdioClientTransport({
    command: "docker",
    args: ["mcp", "gateway", "run", "--profile", "lundproxy"],
    stderr: "inherit"
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const names = tools.map(tool => tool.name);
    console.log("Gateway tools:", names.join(", "));
    for (const name of ["benchmark", "cost", "doctor", "gateways", "ip", "test"]) {
      assert.ok(names.includes(name), `Missing ${name}`);
    }
    for (const [name, args, expected] of [
      ["gateways", { product: "premium" }, /us\.residential\.lundproxy\.com/],
      ["cost", { gb: 5000, rate: 0.5, mbps: 100 }, /1400/]
    ]) {
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError, `${name} failed`);
      assert.match(JSON.stringify(result.structuredContent ?? result.content), expected);
      console.log(name, "passed via Docker MCP Gateway");
    }
  } finally {
    await client.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
