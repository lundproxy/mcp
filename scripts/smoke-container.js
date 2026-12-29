"use strict";

const assert = require("node:assert/strict");
const { Client } = require("@modelcontextprotocol/client");
const { StdioClientTransport } = require("@modelcontextprotocol/client/stdio");
const { version } = require("../package.json");

async function smoke(image, offline) {
  const client = new Client({ name: "container-check", version });
  const transport = new StdioClientTransport({
    command: "docker",
    args: ["run", "--pull=never", "--rm", "-i", "--network=none", "--read-only",
      "--cap-drop=ALL", "--security-opt=no-new-privileges", image, ...(offline ? ["--offline"] : [])],
    stderr: "inherit"
  });
  try {
    await client.connect(transport);
    assert.equal(client.getServerVersion().version, version);
    const { tools } = await client.listTools();
    const names = tools.map(tool => tool.name).sort();
    assert.deepEqual(names, offline ? ["cost", "gateways"] :
      ["benchmark", "cost", "doctor", "gateways", "ip", "test"]);
    const gateways = await client.callTool({ name: "gateways", arguments: { product: "premium" } });
    assert.equal(gateways.isError, false);
    assert.match(JSON.stringify(gateways.structuredContent), /us\.residential\.lundproxy\.com/);
    const cost = await client.callTool({ name: "cost", arguments: { gb: 5000, rate: 0.5, mbps: 100 } });
    assert.equal(cost.isError, false);
    assert.equal(cost.structuredContent.savingsUSD, 1400);
    console.log(offline ? "Offline:" : "Default:", names.join(", "), "— both local calls passed");
  } finally {
    await client.close();
  }
}

async function main() {
  const image = process.argv[2];
  assert.ok(image && !image.startsWith("-"), "Pass a locally available image reference");
  await smoke(image, false);
  await smoke(image, true);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
