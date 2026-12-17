#!/usr/bin/env node
/**
 * 浮层贴边探针 —— 舞台 / 列表的临时菜单是否会溢出窗口。
 *
 * 复现路径：暗场（舞台独占整窗）→ 点底部工具条「更多」→ 量 `.menu` 与视口的关系。
 * 只读不改产品代码；同时量左轨「更多」、播放模式、倍速与音量浮层。
 *
 * 用法：
 *   node tools/design-fidelity/stage/menu-probe.mjs --url http://localhost:5678 \
 *     [--widths 1400,1200] [--heights 900,760] [--shot out/menu]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { navUser, playListSeed } from "./mock-data.mjs";

const argOf = name => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};
const BASE = (argOf("--url") || "http://localhost:5678").replace(/\/$/, "");
const WIDTHS = (argOf("--widths") || "1400,1200").split(",").map(Number);
const HEIGHTS = (argOf("--heights") || "900,760").split(",").map(Number);
const SHOT = argOf("--shot") ? path.resolve(process.cwd(), argOf("--shot")) : null;
if (SHOT) mkdirSync(SHOT, { recursive: true });
/** 播种的播放项类型：`mv` 会多出「点赞」，用来复现报告里的 7 项「更多」菜单。 */
const SEED_TYPE = argOf("--type") || "audio";
const seedState = () => {
  const seed = playListSeed();
  if (SEED_TYPE === "audio") return seed;
  return {
    ...seed,
    state: {
      ...seed.state,
      list: seed.state.list.map(item => ({ ...item, type: SEED_TYPE, totalPage: 1, pageIndex: 1 })),
    },
  };
};

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find(existsSync);
if (!CHROME) {
  console.error("未找到 Chrome / Chromium");
  process.exit(127);
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const debugPort = 9810 + Math.floor(Math.random() * 80);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--no-proxy-server",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-menu-${process.pid}`,
  "about:blank",
]);
const cleanup = () => {
  try {
    child.kill("SIGKILL");
  } catch {}
};
process.on("exit", cleanup);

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
  if (message.method === "Runtime.exceptionThrown") {
    const detail = message.params?.exceptionDetails;
    console.error("PAGE EXCEPTION:", detail?.exception?.description || detail?.text || "unknown");
  }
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
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

const evaluate = async (expression, tries = 3) => {
  try {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  } catch (error) {
    if (tries > 1) {
      await sleep(300);
      return evaluate(expression, tries - 1);
    }
    throw error;
  }
};
const until = async (expression, timeout = 15000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true;
    await sleep(150);
  }
  return false;
};

const headers = [
  { name: "access-control-allow-origin", value: BASE },
  { name: "access-control-allow-credentials", value: "true" },
  { name: "content-type", value: "application/json" },
];
const json = value => Buffer.from(JSON.stringify(value)).toString("base64");

ws.addEventListener("message", async event => {
  const message = JSON.parse(event.data);
  if (message.method !== "Fetch.requestPaused") return;
  const { requestId, request } = message.params;
  try {
    if (request.method === "OPTIONS") {
      await send("Fetch.fulfillRequest", {
        requestId,
        responseCode: 204,
        responseHeaders: [
          ...headers,
          { name: "access-control-allow-headers", value: "*" },
          { name: "access-control-allow-methods", value: "GET,POST,OPTIONS" },
        ],
      });
      return;
    }
    if (request.url.includes("/x/web-interface/nav")) {
      await send("Fetch.fulfillRequest", {
        requestId,
        responseCode: 200,
        responseHeaders: headers,
        body: json(navUser(false)),
      });
      return;
    }
    if (request.url.includes("/passport-login/web/cookie/info")) {
      await send("Fetch.fulfillRequest", {
        requestId,
        responseCode: 200,
        responseHeaders: headers,
        body: json({ code: 0, message: "0", ttl: 1, data: { refresh: false, timestamp: 0 } }),
      });
      return;
    }
    await send("Fetch.failRequest", { requestId, errorReason: "Failed" });
  } catch {
    try {
      await send("Fetch.continueRequest", { requestId });
    } catch {}
  }
});
await send("Fetch.enable", {
  patterns: [
    { urlPattern: "*://api.bilibili.com/*", requestStage: "Request" },
    { urlPattern: "*://passport.bilibili.com/*", requestStage: "Request" },
  ],
});

/** 菜单几何：把每个 .menu 与视口内边界做比较。 */
const MEASURE = `(() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const menus = [...document.querySelectorAll('.menu')].map(el => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      label: (el.querySelector('.menu-label')?.textContent || '(无标题)').trim(),
      items: el.querySelectorAll('.menu-item').length,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      overflowBottom: Math.round(r.bottom - vh),
      overflowTop: Math.round(-r.top),
      overflowRight: Math.round(r.right - vw),
      overflowLeft: Math.round(-r.left),
      maxHeight: cs.maxHeight,
      overflowY: cs.overflowY,
    };
  });
  return { vw, vh, menus };
})()`;

const click = async selector => {
  const ok = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    el.click();
    return true;
  })()`);
  await sleep(350);
  return ok;
};
const closeMenus = async () => {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "left", clickCount: 1 });
  await sleep(200);
};

const results = [];
let seq = 0;
for (const height of HEIGHTS) {
  for (const width of WIDTHS) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: `${BASE}/?probe=${++seq}` });
    await until("Boolean(document.querySelector('.win'))", 20000);
    await evaluate(
      `localStorage.setItem('play-list-store', ${JSON.stringify(JSON.stringify(seedState()))});
       localStorage.setItem('play-current-time', '47');
       true`,
    );
    await send("Page.navigate", { url: `${BASE}/?probe=${++seq}#/` });
    await until("Boolean(document.querySelector('.win'))", 20000);
    await until("Boolean(document.querySelector('.stage:not(.is-idle)'))", 15000);

    // 1) 暗场：舞台独占整窗，工具条贴到底部 —— 报告里的复现态。
    const wentDark = await click('[aria-label="暗场（舞台独占整窗）"]');
    await sleep(400);
    const stageIdle = await evaluate("Boolean(document.querySelector('.stage.is-idle'))");

    const cases = [
      { name: "舞台「更多」（暗场）", selector: '[aria-label="更多"]' },
      {
        name: "播放模式",
        selector: '[aria-label^="顺序播放"],[aria-label^="列表循环"],[aria-label^="随机播放"],[aria-label^="单曲循环"]',
      },
      { name: "「倍速」", selector: '[aria-label^="倍速"]' },
      { name: "音量", selector: '[aria-label^="音量"]' },
    ];
    for (const item of cases) {
      const opened = await click(item.selector);
      const geo = opened ? await evaluate(MEASURE) : { menus: [], note: "未找到触发按钮" };
      if (SHOT && geo.menus?.length) {
        const shot = await send("Page.captureScreenshot", { format: "png" });
        writeFileSync(
          path.join(SHOT, `dark-${width}x${height}-${results.length}.png`),
          Buffer.from(shot.data, "base64"),
        );
      }
      results.push({
        viewport: `${width}x${height}`,
        lights: wentDark ? "dark" : "house",
        stageIdle,
        case: item.name,
        ...geo,
      });
      await closeMenus();
    }

    if (wentDark) {
      await click('[aria-label="回到场灯（显示浏览区）"]');
      await sleep(300);
    }

    // 2) 场灯态：左轨「更多」/ 账户 —— 贴窗口下沿的同类浮层。
    for (const item of [
      { name: "左轨「更多」", selector: 'button[title^="更多"]' },
      { name: "左轨账户", selector: '[aria-label="账户菜单"],[aria-label="登录"]' },
    ]) {
      const opened = await click(item.selector);
      const geo = opened ? await evaluate(MEASURE) : { menus: [], note: "未找到触发按钮" };
      if (SHOT && geo.menus?.length) {
        const shot = await send("Page.captureScreenshot", { format: "png" });
        writeFileSync(
          path.join(SHOT, `house-${width}x${height}-${results.length}.png`),
          Buffer.from(shot.data, "base64"),
        );
      }
      results.push({ viewport: `${width}x${height}`, lights: "house", case: item.name, ...geo });
      await closeMenus();
    }
  }
}

console.log(JSON.stringify(results, null, 2));
const bad = results.flatMap(row =>
  (row.menus || [])
    .filter(m => m.overflowBottom > 0 || m.overflowTop > 0 || m.overflowRight > 0 || m.overflowLeft > 0)
    .map(m => ({ viewport: row.viewport, lights: row.lights, case: row.case, label: m.label, ...m })),
);
if (bad.length) {
  console.error(`\n✗ ${bad.length} 个浮层溢出视口`);
} else {
  console.log("\n✓ 所有浮层都在视口内");
}
ws.close();
cleanup();
process.exit(bad.length ? 1 : 0);
