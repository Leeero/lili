#!/usr/bin/env node
/**
 * 键盘 / 焦点可见性探针 —— G8 无障碍回归。
 *
 * 验证三件事：
 *   1. Tab 能遍历壳层与舞台控件，焦点不逃出 `.win`；
 *   2. 每个键盘焦点都命中 `:focus-visible`，且有可见指示（2px 描边或颜色变化）；
 *   3. 键盘可完成导航（左轨 Enter）与搜索（输入 + Enter）。
 *
 * 前置：生产构建 + 静态伺服（或 dev server），默认 http://localhost:5678。
 * 用法：node tools/design-fidelity/stage/a11y-keyboard.mjs [--url http://127.0.0.1:4174]
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import process from "node:process";

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find(existsSync);
if (!CHROME) {
  console.error("未找到 Chrome / Chromium");
  process.exit(127);
}

const argOf = name => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};
const BASE = (argOf("--url") || "http://localhost:5678").replace(/\/$/, "");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const debugPort = 9850 + Math.floor(Math.random() * 200);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-a11y-${process.pid}`,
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
try {
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
} catch {}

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

const until = async (expression, timeout = 8000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true;
    await sleep(120);
  }
  return false;
};

const pressKey = async (key, code, windowsVirtualKeyCode) => {
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key,
    code,
    windowsVirtualKeyCode,
    nativeVirtualKeyCode: windowsVirtualKeyCode,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key,
    code,
    windowsVirtualKeyCode,
    nativeVirtualKeyCode: windowsVirtualKeyCode,
  });
  await sleep(40);
};
const pressTab = () => pressKey("Tab", "Tab", 9);
const pressEnter = () => pressKey("Enter", "Enter", 13);

const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) console.log(`  ✔ ${name}`);
  else {
    console.log(`  ✖ ${name}${detail ? `：${detail}` : ""}`);
    failures.push(name);
  }
};

const activeInfo = () =>
  evaluate(`(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    const snapshot = window.__focusSnap?.get(el);
    const outline = style.outlineStyle + " " + style.outlineWidth;
    const changed = Boolean(
      snapshot &&
        (snapshot.outline !== outline ||
          snapshot.bg !== style.backgroundColor ||
          snapshot.border !== style.borderColor ||
          snapshot.shadow !== style.boxShadow),
    );
    return {
      tag: el.tagName,
      label: el.getAttribute("aria-label") || (el.textContent || "").trim().slice(0, 16),
      inside: Boolean(el.closest(".win")),
      focusVisible: el.matches(":focus-visible"),
      outlineWidth: Number.parseFloat(style.outlineWidth) || 0,
      changed,
    };
  })()`);

const snapshotFocusStyles = () =>
  evaluate(`(() => {
    const active = document.activeElement;
    if (active && active !== document.body) active.blur();
    document.body.tabIndex = -1;
    document.body.focus();
    window.__focusSnap = new WeakMap();
    const els = document.querySelectorAll(
      'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    for (const el of els) {
      const style = getComputedStyle(el);
      window.__focusSnap.set(el, {
        outline: style.outlineStyle + " " + style.outlineWidth,
        bg: style.backgroundColor,
        border: style.borderColor,
        shadow: style.boxShadow,
      });
    }
    return els.length;
  })()`);

await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send("Page.bringToFront");
await send("Page.navigate", { url: `${BASE}/#/` });
for (let i = 0; i < 120; i += 1) {
  await sleep(250);
  if (await evaluate("Boolean(document.querySelector('.win'))")) break;
}
await until("Boolean(document.querySelector('.rail, .stage'))");

/* ── 1. 全路由 Tab 遍历与焦点可见性 ─────────────── */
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
const EXPECT = {
  "/": "搜索音乐视频或创作者",
  "/queue": "随机时保持分P顺序 · 开",
  "/settings": "常规",
  "/nope": "回到发现音乐",
};

console.log("\n▸ Tab 遍历（14 路由）");
const allStops = [];
for (const route of ROUTES) {
  await send("Page.navigate", { url: `${BASE}/#${route}` });
  await until("Boolean(document.querySelector('.win'))", 15000);
  await until(`location.hash === ${JSON.stringify(route)}`, 5000);
  await until("Boolean(document.querySelector('.browse-body'))", 8000);
  await send("Page.bringToFront");
  await sleep(300);
  await snapshotFocusStyles();

  const stops = [];
  for (let i = 0; i < 40; i += 1) {
    await pressTab();
    const info = await activeInfo();
    if (!info) break;
    stops.push(info);
    if (!info.inside) break;
    if (stops.length >= 24) break;
  }
  allStops.push(...stops);

  const escaped = stops.filter(stop => !stop.inside);
  const invisible = stops.filter(stop => !stop.focusVisible);
  const noIndicator = stops.filter(stop => !(stop.outlineWidth >= 2 || stop.changed));
  const expected = EXPECT[route];
  const hasExpected = !expected || stops.some(stop => stop.label === expected);
  const reason = [
    stops.length < 8 ? `停靠点仅 ${stops.length}` : "",
    escaped.length ? `逃出 ${escaped.map(stop => stop.label).join("/")}` : "",
    invisible.length ? `非 focus-visible ${invisible.map(stop => stop.label).join("/")}` : "",
    noIndicator.length ? `无指示 ${noIndicator.map(stop => stop.label).join("/")}` : "",
    hasExpected ? "" : `未覆盖「${expected}」`,
  ]
    .filter(Boolean)
    .join("；");

  check(`${route} 焦点 ${stops.length} 个全部可见`, reason === "", reason);
}

check(
  "全部路由焦点不逃出 .win",
  allStops.every(stop => stop.inside),
  allStops
    .filter(stop => !stop.inside)
    .map(stop => stop.label)
    .join(" / "),
);
check(
  "全部路由命中 :focus-visible",
  allStops.every(stop => stop.focusVisible),
  allStops
    .filter(stop => !stop.focusVisible)
    .map(stop => stop.label)
    .join(" / "),
);
const noIndicator = allStops.filter(stop => !(stop.outlineWidth >= 2 || stop.changed));
check("全部路由有可见焦点指示", noIndicator.length === 0, noIndicator.map(stop => stop.label).join(" / "));
check(
  "焦点覆盖左轨",
  allStops.filter(stop => ["发现音乐", "音乐榜单", "我的音乐", "本地音乐", "下载管理"].includes(stop.label)).length >=
    5,
);

/* ── 2. 键盘导航（左轨 Enter） ──────────────────── */
console.log("\n▸ 键盘导航");
await send("Page.navigate", { url: `${BASE}/#/` });
await until("Boolean(document.querySelector('.win'))");
await snapshotFocusStyles();
let reachedLibrary = false;
for (let i = 0; i < 20; i += 1) {
  await pressTab();
  const info = await activeInfo();
  if (!info) break;
  if (info.label === "我的音乐") {
    reachedLibrary = true;
    break;
  }
}
check("Tab 可达「我的音乐」", reachedLibrary);
if (reachedLibrary) {
  await pressKey(" ", "Space", 32);
  check("Space 触发路由切换", await until("location.hash === '#/library'", 5000), await evaluate("location.hash"));
}

/* ── 3. 键盘搜索 ───────────────────────────────── */
console.log("\n▸ 键盘搜索");
await send("Page.navigate", { url: `${BASE}/#/` });
await until("Boolean(document.querySelector('.win'))");
await snapshotFocusStyles();
let reachedSearch = false;
for (let i = 0; i < 20; i += 1) {
  await pressTab();
  const info = await activeInfo();
  if (!info) break;
  if (info.label === "搜索音乐视频或创作者") {
    reachedSearch = true;
    break;
  }
}
check("Tab 可达搜索框", reachedSearch);
if (reachedSearch) {
  await send("Input.insertText", { text: "夏夜" });
  check(
    "输入进入搜索框",
    await until(`document.activeElement?.value === '夏夜'`, 3000),
    await evaluate(`document.activeElement?.value ?? ''`),
  );
  await pressEnter();
  check(
    "Enter 进入搜索路由",
    await until("location.hash.startsWith('#/search')", 5000),
    await evaluate("location.hash"),
  );
}

cleanup();
if (failures.length) {
  console.error(`\n✖ ${failures.length} 项无障碍检查失败`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log("\n✔ 键盘与焦点可见性通过");
