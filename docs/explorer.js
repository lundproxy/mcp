"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const number = n => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const usd = n => "$" + number(n);
  const examples = window.lundExamples;
  const titles = {
    doctor: "Trace the tunnel", test: "Test a connection", ip: "Check the exit IP",
    benchmark: "Measure latency", gateways: "Find a gateway", cost: "Compare costs"
  };
  const hints = {
    doctor: "Each stage shows its own duration. A numeric gateway skips DNS. An HTTPS proxy adds a separate TLS handshake before CONNECT.",
    test: "One HTTPS request through the configured proxy. A pass here confirms this route, not access to every destination.",
    ip: "The result is the address seen by the destination, not the gateway address. These examples use reserved documentation IPs.",
    benchmark: "Each sample opens a fresh tunnel. Latency percentiles use successful samples only. File checks include setup time.",
    gateways: "The gateway selects the entry region, not the exit country. Use the complete proxy username and port from your console.",
    cost: "Estimates use the CLI’s bundled monthly plans. All workers share the speed. Confirm current rates before buying."
  };
  let example;
  let resetCopy;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function summary(text, detail) {
    $("answer").append(element("strong", text, "headline"), element("p", detail, "detail"));
  }

  function metrics(rows) {
    const list = element("dl", undefined, "metrics");
    for (const [label, value] of rows) {
      const row = element("div");
      row.append(element("dt", label), element("dd", value));
      list.append(row);
    }
    $("answer").append(list);
  }

  function present(name, r) {
    if (name === "doctor") {
      const trace = element("ol", undefined, "trace");
      for (const step of r.steps) {
        const part = element("li", undefined, step.ok ? "pass" : "fail");
        const icon = element("b", step.ok ? "✓" : "×");
        icon.setAttribute("aria-label", step.ok ? "Passed" : "Failed");
        part.append(icon, element("span", step.stage), element("small",
          step.status ? step.status + " · " + step.ms + " ms" : step.stage === "CONFIG" ? r.auth : step.ms + " ms"));
        trace.append(part);
      }
      $("answer").append(trace);
    }
    if (!r.ok) {
      summary(r.error.stage + " " + (r.error.status || "timeout") + " · " + number(r.ms) + " ms",
        r.error.status === 407 ? "The gateway rejected authentication before TLS. Check the proxy credentials, assigned port and plan status." :
          "CONNECT succeeded, but the destination TLS handshake missed its deadline. Check the route and timeout.");
    } else if (name === "ip") {
      summary(r.ip, "Exit IP reported by the destination.");
    } else if (name === "test" || name === "doctor") {
      summary("Connection passed · " + r.ms + " ms", "The HTTPS request returned 200. Exit IP: " + r.ip);
    } else if (name === "gateways") {
      const item = r.products[0];
      summary(item.name, item.port);
      if (item.hosts) {
        const list = element("dl", undefined, "hosts");
        for (const [region, label] of [["us", "US"], ["as", "Asia"], ["eu", "EU"]]) {
          list.append(element("dt", label), element("dd", item.hosts[region]));
        }
        $("answer").append(list);
      }
    } else if (name === "benchmark") {
      summary(r.succeeded + " of " + r.requested + " probes passed", r.mode === "download" ?
        "One 1 MiB test file, including connection setup." : "Sequential connections to the exit IP service.");
      const rows = [["Median", r.p50Ms + " ms"], ["p95", r.p95Ms + " ms"]];
      if (r.meanMbps) rows.push(["Mean speed", r.meanMbps + " Mbps"]);
      else rows.push(["Fastest", Math.min(...r.results.map(x => x.ms)) + " ms"]);
      metrics(rows);
    } else if (name === "cost") {
      const delta = r.savingsUSD;
      const title = !r.fitsPlan ? "The selected speed is too low" :
        delta === 0 ? "Both plans cost the same" : (delta > 0 ? "Fixed speed" : "Per-GB pricing") + " saves " + usd(Math.abs(delta)) + "/month";
      summary(title, r.fitsPlan ? "Break-even volume: " + number(r.breakEvenGB) + " GB/month." :
        r.minimumPlan ? "Try " + r.minimumPlan.mbps + " Mbps or a longer transfer window." : "Allow more time for transfers.");
      metrics([["Per GB", usd(r.meteredUSD)], [r.plan.mbps + " Mbps", usd(r.plan.usd)], ["Capacity", number(r.capacityGB) + " GB"]]);
    }
  }

  function clearCopy() {
    clearTimeout(resetCopy);
    $("copy-call").textContent = "Copy call";
    $("copy-prompt").textContent = "Copy prompt";
    $("copy-status").textContent = "";
    $("fallback").hidden = true;
  }
  function render() {
    clearCopy();
    example = examples[Number($("example").value)];
    const { call, result, prompt } = example;
    const name = call.name;
    const data = ["cost", "gateways"].includes(name);
    $("name").textContent = name;
    $("badge").textContent = data ? "CLI data" : "Sample response";
    $("question").textContent = prompt;
    $("call").textContent = name + " " + JSON.stringify(call.arguments);
    $("answer").replaceChildren();
    $("answer").classList.toggle("bad", !result.ok);
    present(name, result);
    $("answer").hidden = $("json").checked;
    $("call").parentElement.hidden = $("json").checked;
    $("raw").hidden = !$("json").checked;
    $("raw").textContent = JSON.stringify({ params: call, structuredContent: result, isError: !result.ok }, null, 2);
    $("raw").scrollTop = 0;
    $("hint").textContent = hints[name];
  }

  function choose(name) {
    for (const button of $("tool-list").children) button.setAttribute("aria-pressed", String(button.textContent === name));
    $("scenario").firstElementChild.textContent = name === "gateways" ? "Product" : name === "cost" ? "Workload" : "Scenario";
    $("example").replaceChildren();
    examples.forEach(({ call, label }, index) => {
      if (call.name === name) $("example").add(new Option(label, String(index)));
    });
    render();
  }

  for (const [name, title] of Object.entries(titles)) {
    const button = element("button", name);
    button.title = title;
    button.addEventListener("click", () => choose(name));
    $("tool-list").append(button);
  }

  async function copy(event) {
    const button = event.currentTarget;
    const value = button.id === "copy-call" ? JSON.stringify(example.call, null, 2) : example.prompt;
    clearCopy();
    try {
      await navigator.clipboard.writeText(value);
      $("copy-status").textContent = button.id === "copy-call" ? "Tool call copied" : "Prompt copied";
      button.textContent = "Copied!";
      resetCopy = setTimeout(clearCopy, 1600);
    } catch {
      $("fallback").hidden = false;
      $("selected").value = value;
      $("selected").select();
    }
  }
  $("copy-call").addEventListener("click", copy);
  $("copy-prompt").addEventListener("click", copy);
  $("example").addEventListener("change", render);
  $("json").addEventListener("change", render);
  choose("doctor");
})();
