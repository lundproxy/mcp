"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { spawnSync } = require("node:child_process");
const { Client } = require("@modelcontextprotocol/client");
const { StdioClientTransport } = require("@modelcontextprotocol/client/stdio");
const { createMcpTools } = require("@lundproxy/cli/mcp");
const { config } = require("../src/config");
const { version } = require("../package.json");

const localConfig = config().mcpServers.lundproxy;
const shared = createMcpTools({ env: {} });

async function connect(t, { offline = false, mode = "legacy", url = "" } = {}) {
  const client = new Client({ name: "test", version }, { versionNegotiation: { mode } });
  const errors = [];
  client.onerror = err => errors.push(err.message);
  const transport = new StdioClientTransport({
    ...config({ offline }).mcpServers.lundproxy,
    // Empty overrides prevent accidental fallback to the developer's credentials.
    env: { LUNDPROXY_PROXY_URL: url, LUNDPROXY_BENCHMARK_URL: "" },
    stderr: "pipe"
  });
  let stderr = "";
  transport.stderr.on("data", data => { stderr += data; });
  t.after(async () => {
    await client.close();
    assert.equal(stderr, "");
    assert.deepEqual(errors, []);
  });
  await client.connect(transport);
  return client;
}

for (const mode of ["auto", "legacy"]) {
  test(mode + ": start the real executable, discover the CLI schemas and call both local tools", async t => {
    const client = await connect(t, { mode });
    assert.equal(client.getProtocolEra(), mode === "auto" ? "modern" : "legacy");
    assert.equal(client.getServerVersion().name, "lundproxy");
    assert.equal(client.getServerVersion().version, version);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(x => x.name).sort(), ["benchmark", "cost", "doctor", "gateways", "ip", "test"]);
    for (const tool of tools) {
      const expected = shared.listTools().tools.find(x => x.name === tool.name);
      assert.deepEqual(tool.inputSchema, expected.inputSchema);
      assert.equal(tool.annotations.readOnlyHint, true);
      assert.equal(tool.annotations.openWorldHint, !["cost", "gateways"].includes(tool.name));
    }
    for (const params of [
      { name: "cost", arguments: { gb: 5000, rate: 0.5, mbps: 100 } },
      { name: "cost", arguments: { gb: 50000, mbps: 50 } },
      { name: "gateways", arguments: { product: "premium" } },
      { name: "gateways" }
    ]) {
      const result = await client.callTool(params);
      const direct = await shared.callTool(params);
      assert.deepEqual(result.structuredContent, direct.structuredContent);
      assert.deepEqual(JSON.parse(result.content[0].text), direct.structuredContent);
      assert.equal(result.isError, false);
    }
  });
}

test("offline mode removes network tools and blocks direct calls, including init", async t => {
  const client = await connect(t, { offline: true });
  assert.deepEqual((await client.listTools()).tools.map(x => x.name).sort(), ["cost", "gateways"]);
  for (const name of ["doctor", "benchmark", "ip", "test", "init", "unknown"]) {
    await assert.rejects(client.callTool({ name, arguments: {} }), { code: -32602 });
  }
  assert.equal((await client.callTool({ name: "cost" })).structuredContent.savingsUSD, 1400);
});

test("unknown arguments, out-of-range values and missing credentials fail cleanly", async t => {
  const client = await connect(t);
  for (const [name, args] of [
    ["test", { url: "https://private.example.test" }],
    ["doctor", { password: "example-secret" }], ["ip", { timeout: 1 }],
    ["gateways", { product: "example-secret" }], ["benchmark", { samples: 6 }],
    ["cost", { rate: -1 }], ["cost", { mbps: 123 }], ["benchmark", { download: true }],
    ["doctor", {}], ["test", {}], ["benchmark", {}], ["ip", {}]
  ]) {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true);
    assert.equal(result.structuredContent.error.stage, "CONFIG");
    assert.doesNotMatch(JSON.stringify(result), /example-secret|private\.example/);
  }
  assert.equal((await client.callTool({ name: "gateways" })).isError, false);
});

async function fixture(t, onConnect) {
  const proxy = http.createServer();
  const sockets = new Set();
  proxy.on("connect", (req, socket) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    onConnect(req, socket);
  });
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  t.after(() => {
    for (const s of sockets) s.destroy();
    proxy.close();
  });
  return "http://example-user:example-secret@127.0.0.1:" + proxy.address().port;
}

test("a local CONNECT 407 is structured, redacted, and stops a five-sample run early", async t => {
  let total = 0;
  const url = await fixture(t, (req, socket) => {
    total++;
    assert.equal(req.url, "api64.ipify.org:443");
    assert.ok(req.headers["proxy-authorization"]);
    socket.end("HTTP/1.1 407 Proxy Authentication Required\r\nContent-Length: 0\r\n\r\n");
  });
  const client = await connect(t, { url });
  const report = await client.callTool({ name: "doctor" });
  assert.equal(report.isError, true);
  assert.equal(report.structuredContent.error.status, 407);
  assert.equal(report.structuredContent.error.stage, "CONNECT");
  assert.doesNotMatch(JSON.stringify(report), /example-user|example-secret|127\.0\.0\.1|Basic /);
  const batch = await client.callTool({ name: "benchmark", arguments: { samples: 5 } });
  assert.equal(batch.structuredContent.attempted, 1);
  assert.equal(total, 2);
});

test("MCP cancellation tears down a pending proxy connection and leaves the server usable", { timeout: 8000 }, async t => {
  let accept;
  const accepted = new Promise(resolve => { accept = resolve; });
  const url = await fixture(t, (_, socket) => {
    socket.resume();
    accept(socket);
  });
  const client = await connect(t, { url, mode: "auto" });
  const controller = new AbortController();
  const result = client.callTool({ name: "doctor" }, { signal: controller.signal });
  const socket = await accepted;
  const closed = once(socket, "end");
  controller.abort();
  await assert.rejects(result);
  await closed;
  assert.equal((await client.callTool({ name: "cost" })).isError, false);
});

test("host snippets reference the real executable and never include credentials", () => {
  const vs = config({ vscode: true, offline: true }).servers.lundproxy;
  assert.deepEqual(vs, { ...localConfig, type: "stdio", args: [...localConfig.args, "--offline"] });
  for (const extra of [[], ["--offline"], ["--vscode"], ["--offline", "--vscode"]]) {
    const run = spawnSync(localConfig.command, [...localConfig.args, "--config", ...extra], {
      encoding: "utf8", env: { ...process.env, LUNDPROXY_PASSWORD: "example-secret" }
    });
    assert.equal(run.status, 0);
    assert.doesNotMatch(run.stdout, /example-secret|LUNDPROXY_PASSWORD/);
    assert.deepEqual(JSON.parse(run.stdout), config({ vscode: extra.includes("--vscode"), offline: extra.includes("--offline") }));
  }
  for (const flag of ["--help", "--version", "--unexpected", "--vscode"]) {
    const run = spawnSync(localConfig.command, [...localConfig.args, flag], { encoding: "utf8" });
    if (flag === "--unexpected" || flag === "--vscode") {
      assert.equal(run.status, 2);
      assert.equal(run.stdout, "");
    } else {
      assert.equal(run.status, 0);
      assert.ok(run.stdout.includes(version));
    }
  }
});
