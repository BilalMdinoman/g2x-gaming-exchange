// Finds elements wider than the mobile viewport via Chrome DevTools Protocol.
const CDP = "http://127.0.0.1:9222";
const url = process.argv[2] || "http://localhost:3000/arena/g2x-kano-cup";

async function main() {
  // find/create a page target
  let targets = await (await fetch(`${CDP}/json`)).json();
  let page = targets.find((t) => t.type === "page");
  const wsUrl = page.webSocketDebuggerUrl;
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) =>
    new Promise((res) => {
      const mid = ++id;
      pending.set(mid, res);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 1200, deviceScaleFactor: 1, mobile: true });
  await send("Page.navigate", { url });
  await new Promise((r) => setTimeout(r, 6000));

  const expr = `(() => {
    const vw = document.documentElement.clientWidth;
    const out = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && r.width > 1) {
        const parent = el.parentElement;
        const pr = parent ? parent.getBoundingClientRect() : {right:0};
        out.push({ t: el.tagName, c: (el.getAttribute('class')||'').slice(0,90), right: Math.round(r.right), w: Math.round(r.width), parentWide: pr.right > vw + 1 });
      }
    });
    // culprits = wide elements whose parent is NOT wide (the source of overflow)
    const sources = out.filter(o => !o.parentWide);
    return JSON.stringify({ vw, total: out.length, sources }, null, 2);
  })()`;

  const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
  console.log(res.result?.result?.value ?? JSON.stringify(res));
  ws.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
