#!/usr/bin/env node
/**
 * 实现侧壳层探针 —— S8 结构带复核（1280×800 / 1200×800）。
 *
 * 只验证「壳层矩阵」：路由可达、`.win` 网格宽度、无旧壳层、无横向溢出。
 * 逐图像素比对需在 Electron 夹具环境另行执行；Web 预览受 B 站 CORS 限制时，
 * 页面内容会落在错误态，但壳层结构不受影响。
 *
 * 用法：node tools/design-fidelity/stage/app-probe.mjs --url http://localhost:5678
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find(existsSync);
if (!CHROME) {
  console.error("未找到 Chrome / Chromium");
  process.exit(127);
}

const arg = name => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};
const BASE = (arg("--url") || "http://localhost:5678").replace(/\/$/, "");
const ROUTES = [
  "/",
  "/chart",
  "/library",
  "/collection/1?type=11",
  "/track/BV1",
  "/local-music",
  "/download-list",
  "/search",
  "/queue",
  "/follow",
  "/user/1",
  "/history",
  "/settings",
  "/nope",
];
const WIDTHS = [1280, 1200];
const EXPECTED_GRID = {
  1280: "72px 848px 360px",
  1200: "72px 768px 360px",
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** 实现截图 → 参考图 id。只登记可在 Web 预览稳定落到同一内容态的屏。 */
const REFERENCE_BY_ROUTE = {
  "/": "discover__error",
  "/chart": "chart__error",
  "/library": "library__guest",
  "/collection/1?type=11": "playlist__error",
  "/track/BV1": "track__error",
  "/local-music": "local__empty",
  "/download-list": "downloads__empty",
  "/search": "search__empty",
  "/queue": "queue__default",
  "/follow": "follow__guest",
  "/user/1": "creator__error",
  "/history": "history__guest",
  "/settings": "settings__default",
  "/nope": "notfound__default",
};
const OUT = path.resolve(import.meta.dirname, "out/app");
mkdirSync(OUT, { recursive: true });

const debugPort = 9500 + Math.floor(Math.random() * 200);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-app-probe-${process.pid}`,
  "about:blank",
]);
const cleanup = () => {
  try {
    child.kill("SIGKILL");
  } catch {}
};
process.on("exit", cleanup);
child.on("error", error => {
  console.error("启动 Chrome 失败：", error.message);
  process.exit(1);
});

let browser;
for (let index = 0; index < 80; index += 1) {
  try {
    const res = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    if (res.ok) {
      browser = await res.json();
      break;
    }
  } catch {}
  await sleep(250);
}
if (!browser) {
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

const evaluate = async expression => {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
};

const failures = [];
await send("Emulation.setDeviceMetricsOverride", { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `${BASE}/#/` });
await sleep(1800);

for (const width of WIDTHS) {
  await send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
  for (const route of ROUTES) {
    await send("Page.navigate", { url: `${BASE}/#${route}` });
    let stableTicks = 0;
    for (let attempt = 0; attempt < 48; attempt += 1) {
      await sleep(250);
      const ready = await evaluate(`(() => {
        const win = document.querySelector('.win');
        if (!win) return false;
        const rect = win.getBoundingClientRect();
        const grid = getComputedStyle(win).gridTemplateColumns;
        return Math.round(rect.width) >= innerWidth - 1 && !grid.includes('minmax(');
      })()`);
      stableTicks = ready ? stableTicks + 1 : 0;
      if (stableTicks >= 2) break;
    }
    const probe = await evaluate(`(() => {
      const win = document.querySelector('.win');
      return {
        hasWin: Boolean(win),
        grid: win ? getComputedStyle(win).gridTemplateColumns : '',
        oldShell: Boolean(document.querySelector('.shell4188')),
        overflow: document.documentElement.scrollWidth > innerWidth,
        lights: win?.dataset.lights || '',
        innerWidth,
      };
    })()`);
    const key = `${route} @${width}`;
    if (!probe.hasWin) failures.push(`${key}: 缺少 .win`);
    if (probe.grid !== EXPECTED_GRID[width]) failures.push(`${key}: grid=${probe.grid}`);
    if (probe.oldShell) failures.push(`${key}: 仍存在旧壳层`);
    if (probe.overflow) failures.push(`${key}: 横向溢出`);
    console.log(`${key}  inner=${probe.innerWidth}  grid=${probe.grid}  lights=${probe.lights || "-"}`);

    const reference = REFERENCE_BY_ROUTE[route];
    if (process.argv.includes("--shots") && reference) {
      let rect = null;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        rect = await evaluate(
          "(() => { const el = document.querySelector('.win'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) }; })()",
        );
        if (rect) break;
        await sleep(200);
      }
      if (!rect || rect.width <= 0 || rect.height <= 0) {
        failures.push(`${key}: 截图时 .win 消失`);
      } else {
        const shot = await send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: true,
          clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 },
        });
        writeFileSync(path.join(OUT, `${reference}__${width}.png`), Buffer.from(shot.data, "base64"));
      }
    }
  }
}

/* ── 特殊路由：暗场重定向、迷你窗、托盘菜单 ───────────── */
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `${BASE}/#/` });
await sleep(600);
await send("Page.navigate", { url: `${BASE}/#/now-playing` });
await sleep(650);
const dark = await evaluate(`(() => {
  const win = document.querySelector('.win');
  return {
    hash: location.hash,
    lights: win?.dataset.lights || '',
    grid: win ? getComputedStyle(win).gridTemplateColumns : '',
    overflow: document.documentElement.scrollWidth > innerWidth,
  };
})()`);
if (dark.hash !== "#/" || dark.lights !== "dark" || dark.grid !== "1280px" || dark.overflow) {
  failures.push(`/now-playing: hash=${dark.hash} lights=${dark.lights} grid=${dark.grid} overflow=${dark.overflow}`);
}
console.log(`/now-playing → ${dark.hash}  lights=${dark.lights}  grid=${dark.grid}`);

await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 132, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `${BASE}/#/mini-player` });
await sleep(700);
const mini = await evaluate(`(() => {
  const el = document.querySelector('.mini-stage');
  const rect = el?.getBoundingClientRect();
  return {
    hasMini: Boolean(el),
    width: Math.round(rect?.width || 0),
    height: Math.round(rect?.height || 0),
    overflow: document.documentElement.scrollWidth > innerWidth,
  };
})()`);
if (!mini.hasMini || mini.width !== 360 || mini.height !== 132 || mini.overflow) {
  failures.push(`/mini-player: ${JSON.stringify(mini)}`);
}
console.log(`/mini-player  ${mini.width}×${mini.height}`);

await send("Emulation.setDeviceMetricsOverride", { width: 268, height: 420, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `${BASE}/#/tray-menu` });
await sleep(700);
const tray = await evaluate(`(() => {
  const panel = document.querySelector('.trayMenuPanel');
  return {
    hasPanel: Boolean(panel),
    width: Math.round(panel?.getBoundingClientRect().width || 0),
    menuRole: panel?.getAttribute('role') || '',
  };
})()`);
if (!tray.hasPanel || tray.width !== 240 || tray.menuRole !== "menu")
  failures.push(`/tray-menu: ${JSON.stringify(tray)}`);
console.log(`/tray-menu  panel=${tray.width} role=${tray.menuRole}`);

cleanup();
if (failures.length) {
  console.error(`\n✖ ${failures.length} 项失败`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log("\n✔ 壳层探针通过");
