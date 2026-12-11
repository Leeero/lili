#!/usr/bin/env node
/**
 * 「场灯」保真采集器 —— 以原型为真值，逐屏逐态截图。
 *
 * 用法：
 *   node tools/design-fidelity/stage/capture.mjs                 # 全量（screens + variants + overlays）
 *   node tools/design-fidelity/stage/capture.mjs --only discover # 只采某屏/某 variant 前缀
 *   node tools/design-fidelity/stage/capture.mjs --out out/run-a # 指定输出目录
 *
 * 设计约束（保证可复现）：
 *   1. 视口固定 1400 × 900、DPR 1；隐藏演示条后窗口按 --fit=1 放置，裁切 #win 本体。
 *   2. 采集前清掉全部 interval（原型有 1s 进度计时）、固定 S.time，并模拟
 *      prefers-reduced-motion: reduce（CSS 动画全部停掉）。
 *   3. 每次切换状态后等两帧再截，避免截在重绘中途。
 *   4. 同一状态连采两次应逐字节一致；不一致说明有未冻结的随机/时间源。
 *
 * 输出：<out>/<id>__<width>.png（id 中的 / 替换为 __）。
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const SPEC = JSON.parse(readFileSync(path.join(ROOT, "tools/design-fidelity/stage/screens.json"), "utf8"));
const PROTOTYPE_DIR = path.join(ROOT, SPEC.spec);
const OUT = path.resolve(
  ROOT,
  process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "tools/design-fidelity/stage/out",
);
const ONLY = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find(p => existsSync(p));
if (!CHROME) {
  console.error("未找到 Chrome / Chromium");
  process.exit(127);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── 静态服务原型目录 ─────────────────────────────── */
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const rel = url === "/" ? "/index.html" : url;
  const file = path.join(PROTOTYPE_DIR, rel);
  if (!file.startsWith(PROTOTYPE_DIR) || !existsSync(file)) {
    res.writeHead(404).end("not found");
    return;
  }
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

/* ── 启动 headless Chrome ─────────────────────────── */
const debugPort = 9400 + Math.floor(Math.random() * 200);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  "--no-first-run",
  "--no-default-browser-check",
  `--user-data-dir=/tmp/lili-stage-capture-${process.pid}`,
  "about:blank",
]);
const cleanup = () => {
  try {
    child.kill("SIGKILL");
  } catch {}
  server.close();
};
process.on("exit", cleanup);
child.on("error", e => {
  console.error("启动 Chrome 失败：", e.message);
  process.exit(1);
});

let version = null;
for (let i = 0; i < 80; i++) {
  try {
    const res = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    if (res.ok) {
      version = await res.json();
      break;
    }
  } catch {}
  await sleep(250);
}
if (!version) {
  console.error("Chrome 调试端口未就绪");
  process.exit(1);
}

const tab = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let msgId = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
ws.addEventListener("message", ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
  }
});
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve);
  ws.addEventListener("error", reject);
});
await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setEmulatedMedia", {
  features: [{ name: "prefers-reduced-motion", value: "reduce" }],
});

const evalJS = async expression => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error("求值异常：" + JSON.stringify(r.exceptionDetails));
  return r.result.value;
};

const setViewport = async (width, height) => {
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
};

const freezePage = `(() => {
  for (let i = 1; i < 5000; i++) { clearInterval(i); clearTimeout(i); }
  LILI.S.time = 47;
  LILI.S.playing = true;
})()`;

const applyState = async (screen, setup) => {
  await evalJS(`(() => {
    /* 关掉上一条遗留的浮层（app 内部 overlay 变量只能经由 Esc / 遮罩关闭） */
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.querySelector('#overlay').innerHTML = '';
    /* 视图状态回滚到首屏快照，避免上一条的 setup（标签页/播放列表/队列等）串到下一条 */
    if (window.__S0) {
      const base = JSON.parse(JSON.stringify(window.__S0));
      Object.keys(LILI.S).forEach(k => { if (!(k in base)) delete LILI.S[k]; });
      Object.assign(LILI.S, base);
    }
    document.body.classList.add('hide-demo');
    ${freezePage}
    LILI.S.screen = ${JSON.stringify(screen)};
    LILI.S.state = 'default';
    LILI.S.guest = false;
    LILI.S.lights = 'house';
    LILI.S.preview = null;
    LILI.S.blocked = false;
    LILI.S.keyEdit = null;
    LILI.S.keyConflict = false;
    LILI.S.proxyApplied = false;
    LILI.S.video = false;
    LILI.S.videoPanel = false;
    LILI.S.updatePhase = null;
    ${setup || ""}
    LILI.render();
    return true;
  })()`);
};

const clickSteps = async steps => {
  for (const sel of steps || []) {
    await evalJS(`(() => {
      const el = document.querySelector(${JSON.stringify(sel)});
      if (!el) throw new Error('click target missing: ' + ${JSON.stringify(sel)});
      el.click();
      return true;
    })()`);
    await sleep(120);
  }
};

const capture = async () => {
  await sleep(120);
  const rect = await evalJS(
    "(() => { const r = document.querySelector('#win').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; })()",
  );
  const r = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 },
  });
  return Buffer.from(r.data, "base64");
};

/* ── 采集清单 ─────────────────────────────────────── */
const rows = [];
for (const [screen, states] of Object.entries(SPEC.screens)) {
  for (const state of states)
    rows.push({
      id: `${screen}/${state}`,
      screen,
      setup: `LILI.S.state = ${JSON.stringify(state)}; LILI.S.guest = ${state === "guest"};`,
    });
}
for (const v of SPEC.variants) rows.push({ id: v.id, screen: v.screen, setup: v.setup });
const selected = ONLY ? rows.filter(r => r.id.startsWith(ONLY)) : rows;
const overlays = ONLY ? SPEC.overlays.filter(o => o.id.startsWith(ONLY)) : SPEC.overlays;

mkdirSync(OUT, { recursive: true });
console.log(
  `▸ 原型服务 :${PORT} · Chrome :${debugPort} · ${selected.length + overlays.length} 行 × ${SPEC.widths.length} 宽度 → ${path.relative(ROOT, OUT)}`,
);

await setViewport(1400, 900);
await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/index.html` });
await sleep(1800);
await evalJS("document.fonts.ready.then(() => true)");
await evalJS("window.__S0 = JSON.parse(JSON.stringify(LILI.S)); true");

let count = 0;
for (const width of SPEC.widths) {
  for (const row of selected.concat(overlays)) {
    await setViewport(1400, 900);
    await evalJS(
      `(() => { document.documentElement.style.setProperty('--win-w', '${width}px'); window.dispatchEvent(new Event('resize')); })()`,
    );
    await applyState(row.screen, row.setup);
    if (row.steps) await clickSteps(row.steps);
    await evalJS("window.dispatchEvent(new Event('resize'))");
    const png = await capture();
    const name = `${row.id.replace(/\//g, "__")}__${width}.png`;
    writeFileSync(path.join(OUT, name), png);
    count++;
    if (count % 10 === 0) console.log(`  … ${count}`);
  }
}
console.log(`▸ 完成：${count} 张`);
cleanup();
