// Captures a true mobile-emulated screenshot via Chrome DevTools Protocol.
// usage: node cdp-shot.mjs <url> <outPath> <width> <height>
import { writeFileSync } from "node:fs";
const CDP = "http://127.0.0.1:9222";
const [url, out, w = "390", h = "2600"] = process.argv.slice(2);

async function main() {
  const targets = await (await fetch(`${CDP}/json`)).json();
  const page = targets.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) =>
    new Promise((res) => { const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params })); });
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: +w, height: +h, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url });
  await new Promise((r) => setTimeout(r, 6000));
  const click = process.argv[6];
  if (click) {
    for (const raw of click.split("|")) {
      const [label, nth] = raw.split("#");
      const idx = nth ? Number(nth) - 1 : 0;
      await send("Runtime.evaluate", {
        expression: `[...document.querySelectorAll('button,a')].filter(b=>b.textContent.trim()===${JSON.stringify(label)})[${idx}]?.click()`,
      });
      await new Promise((r) => setTimeout(r, 900));
    }
  }
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  writeFileSync(out, Buffer.from(shot.result.data, "base64"));
  console.log("saved", out);
  ws.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
