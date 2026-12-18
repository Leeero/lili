#!/usr/bin/env node
/**
 * 运行时对比度探针 —— 在生产构建的真实 DOM 上按 WCAG AA 检查可见文字。
 *
 * 做法：对每条路由，取带直接文本的元素，读计算后的文字色与最近可见背景
 * （逐层合成半透明祖先背景），按字号 / 字重选阈值（4.5 或 3.0）。
 * 跳过：禁用控件、隐藏元素、透明文字、背景含图片 / 渐变的子树（无法可靠取色）。
 *
 * 前置：生产构建 + 静态伺服，默认 http://localhost:5678。
 * 用法：node tools/design-fidelity/stage/a11y-contrast.mjs [--url http://127.0.0.1:4174]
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
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const debugPort = 9890 + Math.floor(Math.random() * 80);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-contrast-${process.pid}`,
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

const until = async (expression, timeout = 10000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true;
    await sleep(120);
  }
  return false;
};

/* 页面内扫描：返回 AA 未达标的文字。 */
const scan = `(() => {
  const parse = value => {
    const m = value.match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const parts = m[1].split(/[,/]/).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const lum = c => {
    const f = v => {
      const x = v / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  };
  const visible = el => {
    if (!el.getClientRects().length) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.95;
  };
  const disabled = el =>
    Boolean(el.closest("[disabled], [aria-disabled='true'], fieldset[disabled]"));
  const resolveBackground = el => {
    const layers = [];
    let node = el;
    while (node) {
      const s = getComputedStyle(node);
      if (s.backgroundImage && s.backgroundImage !== "none") return null;
      const bg = parse(s.backgroundColor);
      if (bg && bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 0.999) break;
      }
      node = node.parentElement;
    }
    let out = { r: 11, g: 13, b: 18, a: 1 };
    for (let i = layers.length - 1; i >= 0; i -= 1) out = over(layers[i], out);
    return out;
  };
  const path = el => {
    const bits = [];
    let node = el;
    for (let i = 0; i < 3 && node; i += 1) {
      bits.unshift(node.tagName.toLowerCase() + (node.className && typeof node.className === "string" ? "." + node.className.trim().split(/\\s+/).slice(0, 2).join(".") : ""));
      node = node.parentElement;
    }
    return bits.join(">");
  };

  const failures = [];
  const seen = new Set();
  let checked = 0;
  for (const el of document.querySelectorAll("body *")) {
    if (["SCRIPT", "STYLE", "SVG", "PATH", "OPTION"].includes(el.tagName)) continue;
    if (el.closest("[aria-hidden='true'], [inert]")) continue;
    const direct = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (!direct) continue;
    if (!visible(el) || disabled(el)) continue;
    const s = getComputedStyle(el);
    if (s.color === "rgba(0, 0, 0, 0)" || s.webkitTextFillColor === "rgba(0, 0, 0, 0)") continue;
    const fg = parse(s.color);
    if (!fg) continue;
    const bg = resolveBackground(el);
    if (!bg) continue;
    const size = Number.parseFloat(s.fontSize) || 0;
    const weight = Number.parseInt(s.fontWeight, 10) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const need = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    checked += 1;
    if (r + 1e-6 >= need) continue;
    const text = (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 24);
    const key = text + "|" + s.color + "|" + s.fontSize;
    if (seen.has(key)) continue;
    seen.add(key);
    failures.push({
      text,
      color: s.color,
      bg: "rgb(" + Math.round(bg.r) + " " + Math.round(bg.g) + " " + Math.round(bg.b) + ")",
      ratio: Math.round(r * 100) / 100,
      need,
      size: Math.round(size * 10) / 10,
      weight,
      path: path(el),
    });
  }
  return { checked, failures };
})()`;

const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) console.log(`  ✔ ${name}`);
  else {
    console.log(`  ✖ ${name}${detail ? `：${detail}` : ""}`);
    failures.push(name);
  }
};

await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send("Page.bringToFront");

console.log("\n▸ 运行时对比度（14 路由）");
for (const route of ROUTES) {
  await send("Page.navigate", { url: `${BASE}/#${route}` });
  await until("Boolean(document.querySelector('.win'))", 15000);
  await until(`location.hash === ${JSON.stringify(route)}`, 5000);
  await sleep(500);
  const result = await evaluate(scan);
  const bad = result.failures;
  if (bad.length === 0) {
    check(`${route} 文字对比度达标（检查 ${result.checked} 处）`, true);
    continue;
  }
  check(`${route} 文字对比度达标（检查 ${result.checked} 处）`, false, `${bad.length} 处`);
  for (const item of bad.slice(0, 8)) {
    console.log(
      `      「${item.text}」 ${item.color} on ${item.bg} = ${item.ratio}:1（需 ${item.need}，${item.size}px/${item.weight}） ${item.path}`,
    );
  }
}

cleanup();
if (failures.length) {
  console.error(`\n✖ ${failures.length} 条路由存在 AA 未达标文字`);
  process.exit(1);
}
console.log("\n✔ 运行时文字对比度通过");
