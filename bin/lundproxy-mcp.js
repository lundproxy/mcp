#!/usr/bin/env node
"use strict";

const { version } = require("../package.json");
const args = process.argv.slice(2);
const usage = "Usage: lundproxy-mcp [--offline] [--config [--vscode]] | --help | --version";
const flags = new Set(args);

if (args.length === 1 && ["--version", "-v"].includes(args[0])) {
  console.log(version);
} else if (args.length === 1 && ["--help", "-h"].includes(args[0])) {
  console.log([
    "LundProxy MCP " + version,
    usage,
    "",
    "Start a local Model Context Protocol server over stdin and stdout.",
    "  --offline    Expose only cost and gateways. No live probes.",
    "  --config     Print client setup JSON with absolute paths and exit.",
    "  --vscode     With --config, use the VS Code servers format.",
    "",
    "Live tools read the existing LundProxy CLI configuration or LUNDPROXY_PROXY_URL.",
    "Keep credentials in the host environment, never in arguments or prompts."
  ].join("\n"));
} else if (flags.size !== args.length || args.some(arg => !["--offline", "--config", "--vscode"].includes(arg))
    || (flags.has("--vscode") && !flags.has("--config"))) {
  console.error(usage);
  process.exitCode = 2;
} else if (Number(process.versions.node.split(".")[0]) < 20) {
  console.error("LundProxy MCP requires Node.js 20 or newer.");
  process.exitCode = 1;
} else if (flags.has("--config")) {
  const { config } = require("../src/config");
  console.log(JSON.stringify(config({ offline: flags.has("--offline"), vscode: flags.has("--vscode") }), null, 2));
} else {
  const { serveStdio } = require("@modelcontextprotocol/server/stdio");
  const { createServer } = require("../src/server");
  // SDK negotiates modern discovery or a legacy initialize handshake. Never
  // echo a malformed request (it can contain sensitive data) or log on stdout.
  serveStdio(() => createServer({ offline: flags.has("--offline") }), {
    onerror: () => console.error("LundProxy MCP: protocol or transport error.")
  });
}
