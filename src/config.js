"use strict";

const path = require("node:path");

function config({ offline = false, vscode = false } = {}) {
  const args = [path.resolve(__dirname, "../bin/lundproxy-mcp.js")];
  if (offline) args.push("--offline");
  const server = { command: process.execPath, args };
  return vscode
    ? { servers: { lundproxy: { type: "stdio", ...server } } }
    : { mcpServers: { lundproxy: server } };
}

module.exports = { config };
