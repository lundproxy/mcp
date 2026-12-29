# LundProxy MCP Server

<a href="#get-started"><img src="https://raw.githubusercontent.com/lundproxy/mcp/main/assets/mcp-banner.svg" width="100%" alt="LundProxy MCP — Proxy tools for AI agents. Get started."></a>

<a href="#get-started"><img src="https://raw.githubusercontent.com/lundproxy/mcp/main/assets/get-started.png" width="131" alt="Get started"></a>
<a href="https://www.lundproxy.com/developers/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=mcp&amp;utm_content=documentation"><img src="https://raw.githubusercontent.com/lundproxy/mcp/main/assets/documentation.png" width="160" alt="Documentation"></a>
<a href="https://www.lundproxy.com/app/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=mcp&amp;utm_content=dashboard"><img src="https://raw.githubusercontent.com/lundproxy/mcp/main/assets/dashboard.png" width="128" alt="Dashboard"></a>
<a href="https://lundproxy.github.io/unlimited-residential-proxies/"><img src="https://raw.githubusercontent.com/lundproxy/mcp/main/assets/cost-calculator.svg" width="160" alt="Cost calculator"></a>
<a href="https://t.me/lundproxy?text=I%27d%20like%20help%20connecting%20LundProxy%20MCP."><img src="https://raw.githubusercontent.com/lundproxy/mcp/main/assets/telegram.png" width="117" alt="Telegram"></a>

Ask your AI assistant to **diagnose a proxy connection**, find a regional gateway or compare bandwidth plans. LundProxy MCP brings six read-only tools from [LundProxy CLI](https://github.com/lundproxy/cli) to clients that support the Model Context Protocol over stdio.

[**Try the tool explorer**](https://lundproxy.github.io/mcp/) · [Get started](#get-started) · [Docker MCP catalog](#install-with-docker-mcp-toolkit) · [Tools](#tools) · [Live checks](#live-checks) · [Examples](#examples) · [Shared core](#shared-core) · [FAQ](#frequently-asked-questions)

## Get started

Try the [interactive examples](https://lundproxy.github.io/mcp/) without installing anything. To connect an assistant, use **Node.js 20 or newer** and install [@lundproxy/mcp from npm](https://www.npmjs.com/package/@lundproxy/mcp):

```sh
npm install -g @lundproxy/mcp
lundproxy-mcp --config --offline
```

The second command prints a configuration using the absolute paths of Node.js and the server on this machine. It does not change any files. Start with **offline mode**: `gateways` and `cost` need no account or proxy traffic.

1. **Claude Desktop or another `mcpServers` client:** merge the printed `lundproxy` entry into your existing server configuration. In Claude Desktop, use Settings → Developer → Edit Config.
2. **VS Code:** use `lundproxy-mcp --config --vscode --offline` instead. Merge the entry into the `servers` object in your MCP configuration.
3. Restart the server in your client and ask: **“Which regional gateways can I use for Premium Residential?”**

<details>
<summary>What does the configuration look like?</summary>

```json
{
  "mcpServers": {
    "lundproxy": {
      "command": "node",
      "args": ["/absolute/path/to/mcp/bin/lundproxy-mcp.js", "--offline"]
    }
  }
}
```

Use the paths printed by the helper, especially on Windows or when the desktop app has a different PATH. If you move the folder, regenerate the configuration. The client launches the server; you don't need an HTTP service or an open port.

Prefer to run from source? Clone [lundproxy/mcp](https://github.com/lundproxy/mcp), run `npm ci` in the repository folder, then use `node bin/lundproxy-mcp.js --config --offline`.

</details>

### Run with Docker

Use the [Docker Hub image](https://hub.docker.com/r/lundproxyadmin/lundproxy-mcp) on Linux AMD64 or ARM64 instead of installing Node.js. The [official MCP Registry entry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.lundproxy%2Fmcp/versions/latest) is `io.github.lundproxy/mcp`.

```sh
docker pull lundproxyadmin/lundproxy-mcp:0.1.0
docker run --rm lundproxyadmin/lundproxy-mcp:0.1.0 --version
```

The version check prints `0.1.0`. Merge this entry into your MCP client and restart it:

```json
{
  "mcpServers": {
    "lundproxy": {
      "command": "docker",
      "args": ["run", "--rm", "-i", "--network=none", "lundproxyadmin/lundproxy-mcp:0.1.0", "--offline"]
    }
  }
}
```

Ask **“Which regional gateways can I use for Premium Residential?”** The client talks over standard input and output. No listening port, proxy credentials or traffic are needed for `gateways` or `cost`.

For live tools, remove `--offline` and replace `"--network=none"` with `"-e", "LUNDPROXY_PROXY_URL"` before the image name. Supply the value in your client's environment, not in the arguments. The container does not inherit your local CLI settings. [Image terms](https://github.com/lundproxy/mcp/blob/main/IMAGE-LICENSE.txt)

### Install with Docker MCP Toolkit

The [LundProxy catalog](https://hub.docker.com/r/lundproxyadmin/lundproxy-catalog) is maintained by LundProxy, separate from Docker's curated catalog. Use a running Docker engine and [MCP Toolkit](https://docs.docker.com/ai/mcp-catalog-and-toolkit/) with profile support. The [clean installation test](https://github.com/lundproxy/mcp/actions/runs/52557215900) used plugin v0.44.3.

Import the catalog, check its single server, then create a new profile once:

```sh
docker mcp catalog pull lundproxyadmin/lundproxy-catalog:latest
docker mcp catalog server ls lundproxyadmin/lundproxy-catalog:latest
docker pull lundproxyadmin/lundproxy-mcp:0.1.0
docker mcp profile create --name LundProxy --id lundproxy --server catalog://lundproxyadmin/lundproxy-catalog:latest/io-github-lundproxy-mcp
docker mcp profile show lundproxy
```

Look for `io-github-lundproxy-mcp`. To pin the catalog, replace `:latest` with `:0.1.0` in all three catalog references. The `lundproxy-catalog` artifact is metadata, while `lundproxy-mcp` is the runnable image.

Use this entry **instead of** the direct Docker configuration above. Your client will run `docker mcp gateway run --profile lundproxy` over stdio:

```json
{
  "mcpServers": {
    "lundproxy": {
      "command": "docker",
      "args": ["mcp", "gateway", "run", "--profile", "lundproxy"]
    }
  }
}
```

Restart the client and ask **“Compare 5,000 GB at $0.50/GB with 100 Mbps.”** The gateway exposes the six LundProxy tools alongside Docker's own tools. Both `cost` and `gateways` work without credentials. For live checks, configure `LUNDPROXY_PROXY_URL` as a secret for the imported server in MCP Toolkit.

## Tools

| Tool | Example request | Traffic |
| --- | --- | --- |
| `gateways` | Which host and port should I use for Unmetered Residential Ports? | Offline |
| `cost` | Compare 5,000 GB at $0.50/GB with 100 Mbps. | Offline |
| `ip` | What exit IP does the destination see? | One probe |
| `test` | Does an HTTPS request work through this proxy? | One probe |
| `doctor` | Did my connection fail at CONNECT or during TLS? | One probe |
| `benchmark` | Show median and p95 latency across three connections. | 1–5 sequential probes |

The assistant receives the same result as JSON text and as `structuredContent`. A failed check sets `isError` and includes the failure stage, a code and, when available, an HTTP status. Unknown or disabled tools produce a protocol error.

## Live checks

Remove `--offline` from the client's launch arguments to expose all six tools. Provide the server with a proxy through **one** of these routes:

- **Existing CLI setup:** run `lundproxy init` separately if you have not saved the gateway yet. For password authentication, pass `LUNDPROXY_USERNAME` and `LUNDPROXY_PASSWORD` to the server through your client's secret management. For IP allowlisting, authorize the machine's source IP on the plan.
- **Environment only:** set `LUNDPROXY_PROXY_URL` in the server's environment. Use the complete HTTP(S) proxy URL with an explicit port. This overrides saved CLI settings. An HTTP proxy does not encrypt credentials on the first hop; use an HTTPS gateway when supported.

Copy the gateway and port from your [LundProxy console](https://www.lundproxy.com/app/?utm_source=github&utm_medium=referral&utm_campaign=mcp&utm_content=setup). The gateway selects an entry region, not the exit country. Keep the complete generated username, including country and session settings.

**Keep passwords out of prompts, tool calls and checked-in configuration.** The server cannot run shell commands, set credentials, rewrite CLI configuration or accept a destination URL as a tool argument. It never falls back to a direct connection. Only enable live tools for trusted clients: calls consume traffic, and results can reveal the exit IP to the model.

## Examples

### Find the failure stage

> Is my proxy working? Show me each connection stage.

```json
{ "name": "doctor", "arguments": { "timeout": 10000 } }
```

Example of a rejected login, abbreviated:

```text
CONFIG         OK      username
DNS            OK      8 ms
TCP            OK      46 ms
CONNECT 407    FAIL    71 ms
```

A **407** means the gateway rejected authentication before the destination TLS handshake. Check the proxy credentials, assigned port, plan status or IP allowlist. If CONNECT succeeded but TLS timed out, investigate the route and destination instead. HTTPS gateways add a separate `PROXY_TLS` stage.

### Compare bandwidth plans

> Would a 100 Mbps plan cover 5,000 GB each month at eight hours per day and 80% utilization?

```json
{ "name": "cost", "arguments": { "gb": 5000, "rate": 0.5, "mbps": 100, "hours": 8, "days": 30, "utilization": 80 } }
```

The bundled rates give **$2,500 metered vs. $1,100 fixed** and an estimated capacity of **8,640 GB/month**. All workers share the speed. When the workload exceeds the available capacity, the tool suppresses the savings figure. Estimates are not quotes.

[Cost calculator](https://lundproxy.github.io/unlimited-residential-proxies/) · [Current pricing](https://www.lundproxy.com/pricing.html?product=unlimitedBandwidth&utm_source=github&utm_medium=referral&utm_campaign=mcp&utm_content=cost#configure)

### Check latency

```json
{ "name": "benchmark", "arguments": { "samples": 3, "timeout": 10000 } }
```

Latency checks use [ipify](https://www.ipify.org/) through the configured proxy, as do `ip`, `test` and `doctor`. Each sample opens a fresh tunnel. The default deadline is 10 seconds per probe, adjustable from 250 to 60,000 milliseconds. Percentiles use successful probes only. A 407 stops the run.

For a small transfer check, configure `LUNDPROXY_BENCHMARK_URL` on the host with an HTTPS file you own or may test. Request `download: true` and start with one sample. The file must have an accurate Content-Length, be uncompressed, non-HTML and no larger than 10 MiB. The result includes setup time and is not a sustained speed test.

## Shared core

[`@lundproxy/cli/mcp`](https://github.com/lundproxy/cli/blob/main/src/mcp.js) supplies the JSON schemas, input validation and tool execution. This repository adds stdio transport, capability negotiation, cancellation and offline access controls using the [official MCP SDK](https://github.com/modelcontextprotocol/typescript-sdk). It does not spawn the CLI or maintain a second set of prices or gateway rules.

To test the server and rebuild the explorer from a checkout:

```sh
npm ci
npm test
npm run build:demo
npm run preview
```

Tests launch the executable with the official MCP client and loopback fixtures. No live proxy account is needed. The explorer uses generated tool responses with simulated network measurements. Rebuild its examples after a CLI upgrade. The preview command writes an offline README and explorer to `preview/index.html`.

## Frequently asked questions

<details>
<summary>Do I need a LundProxy account?</summary>

No for the gateway catalog and cost comparison. Live checks need a configured proxy. Ask [Telegram support](https://t.me/lundproxy?text=I%27d%20like%20to%20request%20a%20LundProxy%20MCP%20developer%20trial.) about a developer trial.

</details>

<details>
<summary>Why does my client show only two tools?</summary>

Check for `--offline` in the saved configuration. This mode removes network tools from discovery and rejects direct calls to them. To use live checks, configure the proxy and restart the server without that flag.

</details>

<details>
<summary>Why is the terminal blank when I start the server?</summary>

The client owns stdin and stdout. The server waits for MCP messages, not shell commands. Use `lundproxy-mcp --help` for launch options or the [LundProxy CLI](https://www.npmjs.com/package/@lundproxy/cli) for interactive diagnostics.

</details>

<details>
<summary>Why did my exit IP change?</summary>

Each probe starts a separate connection. For products with sticky sessions, use the same complete session username within the session window.

</details>

[LundProxy CLI](https://github.com/lundproxy/cli) · [Unlimited Residential Proxies](https://github.com/lundproxy/unlimited-residential-proxies) · [High-Bandwidth Proxies](https://github.com/lundproxy/high-bandwidth-proxies) · [Troubleshooting](https://www.lundproxy.com/developers/guides/proxy-errors-retries/?utm_source=github&utm_medium=referral&utm_campaign=mcp&utm_content=errors) · [Contact support](mailto:support@lundproxy.com)
