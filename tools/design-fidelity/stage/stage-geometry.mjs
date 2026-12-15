#!/usr/bin/env node
/**
 * 舞台几何比对 —— 原型 vs 实现（1280 / 1200）。
 *
 * 为什么不是像素：原型舞台里的曲目、封面、歌词是虚构夹具数据，实现渲染真实曲目，
 * 逐像素只会在文字与封面上报差异。舞台的**版式**（各区块的位置与尺寸）与数据无关，
 * 因此这里比对同一组选择器的包围盒，容差 ±2px。
 *
 * 前置：
 *   1. 原型静态目录可读（默认 docs/proposals/stage-2026-12/prototype）；
 *   2. 实现侧开发服务已在跑（默认 http://localhost:5678，`pnpm probe:app` 同一地址）。
 *
 * 实现侧会给 `play-list-store` 写入一条固定的「夏夜的风」播放项，让舞台进入播放态；
 * 原型侧本来就是播放态（`LILI.S.playing = true`）。两侧都固定 47s 进度。
 *
 * 用法：node tools/design-fidelity/stage/stage-geometry.mjs [--url http://localhost:5678]
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const PROTOTYPE_DIR = path.join(ROOT, "docs/proposals/stage-2026-12/prototype");
const BASE = (() => {
  const i = process.argv.indexOf("--url");
  return (i === -1 ? "http://localhost:5678" : process.argv[i + 1]).replace(/\/$/, "");
})();
const WIDTHS = [1280, 1200];
const TOLERANCE = 2;

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find(existsSync);
if (!CHROME) {
  console.error("未找到 Chrome / Chromium");
  process.exit(127);
}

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
const PROTO_PORT = server.address().port;

const debugPort = 9650 + Math.floor(Math.random() * 200);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-stage-geometry-${process.pid}`,
  "about:blank",
]);
const cleanup = () => {
  try {
    child.kill("SIGKILL");
  } catch {}
  server.close();
};
process.on("exit", cleanup);
const sleep = ms => new Promise(r => setTimeout(r, ms));

let version = null;
for (let i = 0; i < 80; i += 1) {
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
const pending = new Map();
let id = 0;
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, { resolve, reject });
    ws.send(JSON.stringify({ id: next, method, params }));
  });
ws.addEventListener("message", event => {
  const message = JSON.parse(event.data);
  const entry = message.id && pending.get(message.id);
  if (!entry) return;
  pending.delete(message.id);
  message.error ? entry.reject(new Error(JSON.stringify(message.error))) : entry.resolve(message.result);
});
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve);
  ws.addEventListener("error", reject);
});
await send("Page.enable");
await send("Runtime.enable");
const evaluate = async (expression, tries = 3) => {
  try {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  } catch (error) {
    // HMR 整页刷新会打断求值；同一 target 刷新后仍可继续。
    if (tries > 1) {
      await new Promise(resolve => setTimeout(resolve, 400));
      return evaluate(expression, tries - 1);
    }
    throw error;
  }
};
const viewport = (width, height = 800) =>
  send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });

const SELECTORS = {
  rail: ".rail",
  browse: ".browse",
  topbar: ".topbar",
  stage: ".stage",
  "stage-head": ".stage-head",
  "stage-body": ".stage-body",
  "stage-cover": ".stage-cover",
  "stage-info": ".stage-info",
  "stage-title": ".stage-title",
  "stage-by": ".stage-by",
  "stage-prog": ".stage-prog",
  "stage-transport": ".stage-transport",
  "stage-tools": ".stage-tools",
  "stage-panel": ".stage-panel",
  "panel-scroll": ".panel-scroll",
  strip: ".strip",
  "strip-cover": ".strip-cover",
};

/** 在页面里量一组选择器，坐标换算成相对根元素。 */
const measure = root => `(() => {
  const rootEl = document.querySelector(${JSON.stringify(root)});
  if (!rootEl) return { ok: false, reason: "missing root" };
  const rr = rootEl.getBoundingClientRect();
  const out = {};
  for (const [key, selector] of Object.entries(${JSON.stringify(SELECTORS)})) {
    const el = document.querySelector(selector);
    if (!el) { out[key] = null; continue; }
    const r = el.getBoundingClientRect();
    out[key] = [Math.round(r.x - rr.x), Math.round(r.y - rr.y), Math.round(r.width), Math.round(r.height)];
  }
  return {
    ok: true,
    root: [Math.round(rr.width), Math.round(rr.height)],
    grid: getComputedStyle(rootEl).gridTemplateColumns,
    rects: out,
  };
})()`;

/* ── 原型侧 ───────────────────────────────────────── */
await viewport(1400, 900);
await send("Page.navigate", { url: `http://127.0.0.1:${PROTO_PORT}/index.html` });
await sleep(1500);
await evaluate("document.fonts.ready.then(() => true)");

const LIGHTS = ["house", "work", "dark"];
const proto = {};
for (const width of WIDTHS) {
  for (const lights of LIGHTS) {
    await evaluate(`(() => {
      document.documentElement.style.setProperty('--win-w', '${width}px');
      window.dispatchEvent(new Event('resize'));
      for (let i = 1; i < 5000; i++) { clearInterval(i); clearTimeout(i); }
      LILI.S.screen = 'discover';
      LILI.S.state = 'default';
      LILI.S.guest = false;
      LILI.S.lights = ${JSON.stringify(lights)};
      LILI.S.time = 47;
      LILI.S.playing = true;
      LILI.render();
      window.dispatchEvent(new Event('resize'));
      return true;
    })()`);
    await sleep(250);
    proto[`${width}:${lights}`] = await evaluate(measure("#win"));
  }
}

/* ── 实现侧 ───────────────────────────────────────── */
await viewport(1280, 800);
await send("Page.navigate", { url: `${BASE}/#/` });
for (let i = 0; i < 120; i += 1) {
  await sleep(250);
  if (await evaluate("Boolean(document.querySelector('.win'))")) break;
}

const track = {
  id: "t1",
  type: "audio",
  title: "夏夜的风",
  ownerName: "林深琴房",
  duration: 242,
  isLossless: true,
  bvid: "BV1xx411c7mD",
  cid: "1",
  sid: 1001,
};
const list = [
  track,
  ...["纸飞机", "潮汐", "河口"].map((title, i) => ({
    id: `seed-${i}`,
    type: "audio",
    title,
    ownerName: "林深琴房",
    duration: 200 + i * 10,
  })),
];
const persist = {
  state: {
    volume: 0.8,
    isMuted: false,
    playMode: 2,
    rate: 1,
    duration: 242,
    list,
    playId: "t1",
    shouldKeepPagesOrderInRandomPlayMode: true,
    isPlaying: true,
  },
  version: 0,
};
await evaluate(
  `localStorage.setItem('play-list-store', ${JSON.stringify(JSON.stringify(persist))});
   localStorage.setItem('play-current-time', '47');
   true`,
);
await send("Page.reload", { ignoreCache: true });
for (let i = 0; i < 80; i += 1) {
  await sleep(250);
  if (await evaluate("Boolean(document.querySelector('.stage-title'))")) break;
}

const waitGridStable = async () => {
  let last = "";
  for (let i = 0; i < 60; i += 1) {
    await sleep(150);
    const grid = await evaluate(
      "(() => { const el = document.querySelector('.win'); return el ? getComputedStyle(el).gridTemplateColumns : ''; })()",
    );
    if (grid === last && !grid.includes("minmax(")) return;
    last = grid;
  }
};

const setLights = async target => {
  const NEED = {
    "house>work": "收起舞台（工作灯）",
    "house>dark": "暗场（舞台独占整窗）",
    "work>house": "展开舞台（场灯）",
    "work>dark": "暗场（舞台独占整窗）",
    "dark>house": "回到场灯（显示浏览区）",
    "dark>work": "回到场灯（显示浏览区）",
  };
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const state = await evaluate(
      "(() => { const el = document.querySelector('.win'); return el ? el.dataset.lights : ''; })()",
    );
    if (state === target) return;
    if (!state) {
      await sleep(250);
      continue;
    }
    const label = NEED[`${state}>${target}`];
    if (!label) throw new Error(`没有从 ${state} 到 ${target} 的控件`);
    await evaluate(`(() => {
      const el = document.querySelector('[aria-label=${JSON.stringify(label)}]');
      if (el) el.click();
      return true;
    })()`);
    await sleep(250);
  }
  console.error(
    "当前：",
    await evaluate(
      "({lights: document.querySelector('.win')?.dataset.lights, since: Math.round(performance.now()), href: location.href})",
    ),
  );
  console.error(
    "控件：",
    await evaluate(
      "Array.from(document.querySelectorAll('[aria-label]')).map(el => el.getAttribute('aria-label')).slice(0, 18)",
    ),
  );
  throw new Error(`无法切换到 ${target}`);
};

const app = {};
for (const width of WIDTHS) {
  await viewport(width, 800);
  await setLights("house");
  await waitGridStable();
  app[`${width}:house`] = await evaluate(measure(".win"));

  await setLights("work");
  await waitGridStable();
  app[`${width}:work`] = await evaluate(measure(".win"));

  await setLights("dark");
  await waitGridStable();
  app[`${width}:dark`] = await evaluate(measure(".win"));

  await setLights("house");
  await waitGridStable();
}

/* ── 比对 ─────────────────────────────────────────── */
const failures = [];
for (const width of WIDTHS) {
  for (const lights of LIGHTS) {
    const key0 = `${width}:${lights}`;
    const a = proto[key0];
    const b = app[key0];
    console.log(`\n▸ ${width}px ${lights}  win: 原型 ${a.root?.join("×")} / 实现 ${b.root?.join("×")}`);
    if (!a.ok || !b.ok) {
      failures.push(`${key0}: 根元素缺失（原型 ${a.reason ?? "ok"} / 实现 ${b.reason ?? "ok"}）`);
      continue;
    }
    if (a.root.join("×") !== b.root.join("×")) {
      failures.push(`${key0}: 窗口尺寸 ${a.root.join("×")} vs ${b.root.join("×")}`);
    }
    const gridA = a.grid.split(/\s+/).map(parseFloat);
    const gridB = b.grid.split(/\s+/).map(parseFloat);
    const gridBad =
      gridA.length !== gridB.length ||
      gridA.some(
        (value, index) =>
          !Number.isFinite(value) || !Number.isFinite(gridB[index]) || Math.abs(value - gridB[index]) > TOLERANCE,
      );
    if (gridBad) {
      failures.push(`${key0}: 网格 ${a.grid} vs ${b.grid}`);
    }
    for (const key of Object.keys(SELECTORS)) {
      const pa = a.rects[key];
      const pb = b.rects[key];
      if (!pa || !pb) {
        const state = !pa && !pb ? "两侧均无" : !pa ? "仅原型有" : "仅实现有";
        console.log(`  ${key.padEnd(16)} ${state}`);
        if (state !== "两侧均无") failures.push(`${width} ${key}: ${state}`);
        continue;
      }
      const hiddenA = pa[2] === 0 || pa[3] === 0;
      const hiddenB = pb[2] === 0 || pb[3] === 0;
      if (hiddenA || hiddenB) {
        console.log(`  ${key.padEnd(16)} ${hiddenA && hiddenB ? "✔ 两侧隐藏" : "✖ 一侧隐藏"}`);
        if (hiddenA !== hiddenB)
          failures.push(`${width} ${key}: 一侧隐藏（原型 ${pa.join(",")} / 实现 ${pb.join(",")}）`);
        continue;
      }
      const delta = pa.map((v, i) => pb[i] - v);
      const bad = delta.some(v => Math.abs(v) > TOLERANCE);
      const fmt = (rect, d) =>
        `(${rect.join(",")})${d ? ` Δ${d[0] >= 0 ? "+" : ""}${d[0]},${d[1] >= 0 ? "+" : ""}${d[1]},${d[2] >= 0 ? "+" : ""}${d[2]},${d[3] >= 0 ? "+" : ""}${d[3]}` : ""}`;
      console.log(`  ${key.padEnd(16)} ${bad ? "✖" : "✔"} ${fmt(pa, bad ? delta : null)}`);
      if (bad) failures.push(`${key0} ${key}: 原型 (${pa.join(",")}) 实现 (${pb.join(",")})`);
    }
  }
}

cleanup();
if (failures.length) {
  console.error(`\n✖ ${failures.length} 项超出 ±${TOLERANCE}px：`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`\n✔ 舞台几何通过（±${TOLERANCE}px）`);
