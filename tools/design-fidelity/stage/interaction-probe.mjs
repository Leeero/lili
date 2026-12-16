#!/usr/bin/env node
/**
 * 交互回归探针 —— 对生产构建跑核心交互，不依赖真实音频 / B 站登录。
 *
 * 覆盖 G8 要求的六类交互：
 *   1. 播放态与舞台信息（固定播放项注入）
 *   2. 舞台菜单：更多 / 倍速 / 播放模式
 *   3. 队列：行播放、移除、清空（含确认弹窗）
 *   4. 收藏入口（打开收藏夹弹窗）
 *   5. 登录弹窗与密码页签
 *   6. 下载入口（Web 桩下落到「已添加下载任务」提示）
 *
 * 前置：生产构建 + 静态伺服（或 dev server），默认 http://localhost:5678。
 * 用法：node tools/design-fidelity/stage/interaction-probe.mjs [--url http://127.0.0.1:4174]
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

const debugPort = 9750 + Math.floor(Math.random() * 200);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-interaction-${process.pid}`,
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
    if (tries > 1 && !/exceptionDetails/.test(String(error))) {
      await sleep(300);
      return evaluate(expression, tries - 1);
    }
    throw error;
  }
};

const until = async (expression, timeout = 6000) => {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await evaluate(expression)) return true;
    await sleep(120);
  }
  return false;
};

const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) {
    console.log(`  ✔ ${name}`);
  } else {
    console.log(`  ✖ ${name}${detail ? `：${detail}` : ""}`);
    failures.push(name);
  }
};

const visible = "el => el.getClientRects().length > 0";

const clickLabel = async (label, scope = "document") => {
  return evaluate(`(() => {
    const root = ${scope === "document" ? "document" : `document.querySelector(${JSON.stringify(scope)})`};
    if (!root) return false;
    const els = [...root.querySelectorAll('[aria-label=${JSON.stringify(label)}]')];
    const el = els.find(${visible});
    if (!el) return false;
    el.click();
    return true;
  })()`);
};

const clickText = async (text, selector = "button, [role='menuitem'], [role='tab']", scope = "document") => {
  return evaluate(`(() => {
    const root = ${scope === "document" ? "document" : `document.querySelector(${JSON.stringify(scope)})`};
    if (!root) return false;
    const els = [...root.querySelectorAll(${JSON.stringify(selector)})];
    const el = els.find(node => node.textContent.trim() === ${JSON.stringify(text)} && (${visible})(node));
    if (!el) return false;
    el.click();
    return true;
  })()`);
};

const textOf = selector => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent?.trim() ?? ""`);
const countOf = selector => evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`);
const dialogTitle = () => evaluate(`document.querySelector('[role="dialog"] .modal-title')?.textContent?.trim() ?? ""`);
const pressEscape = () =>
  evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true");

/* ── 固定播放项 ───────────────────────────────────── */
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
    sid: 2001 + i,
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

await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `${BASE}/` });
for (let i = 0; i < 120; i += 1) {
  await sleep(250);
  if (await evaluate("Boolean(document.querySelector('.win'))")) break;
}
await evaluate(
  `localStorage.setItem('play-list-store', ${JSON.stringify(JSON.stringify(persist))});
   localStorage.setItem('play-current-time', '47');
   true`,
);

let routeSeq = 0;
const openRoute = async route => {
  routeSeq += 1;
  await send("Page.navigate", { url: `${BASE}/?i=${routeSeq}#${route}` });
  const ready = await until("Boolean(document.querySelector('.win'))", 15000);
  await until("Boolean(document.querySelector('.stage-head, .page-head, .state'))", 8000);
  return ready;
};

/** 队列清空等破坏性操作后，重新写入固定播放项再进目标路由。 */
const reseed = async () => {
  routeSeq += 1;
  await send("Page.navigate", { url: `${BASE}/?reset=${routeSeq}` });
  await until("Boolean(document.querySelector('.win'))", 15000);
  await evaluate(
    `localStorage.setItem('play-list-store', ${JSON.stringify(JSON.stringify(persist))});
     localStorage.setItem('play-current-time', '47');
     true`,
  );
};

/* ── 1. 舞台播放态与菜单 ───────────────────────────── */
console.log("\n▸ 舞台与菜单");
await openRoute("/");
check("舞台显示注入曲目", (await textOf(".stage-title")) === "夏夜的风", await textOf(".stage-title"));

await clickLabel("更多", ".stage");
check("更多菜单打开", await until("Boolean(document.querySelector('[role=\"menu\"]'))"));
check(
  "更多菜单含下载项",
  await evaluate(
    "[...document.querySelectorAll('[role=\"menu\"] [role=\"menuitem\"]')].some(el => el.textContent.includes('下载音频'))",
  ),
);
await pressEscape();
check("更多菜单 Esc 关闭", await until("!document.querySelector('[role=\"menu\"]')"));

await clickLabel("倍速 1×", ".stage");
check("倍速菜单打开", await until("Boolean(document.querySelector('[role=\"menu\"]'))"));
await clickText("1.5×", "[role='menuitem']");
check("倍速切到 1.5×", await until("Boolean(document.querySelector('.stage [aria-label=\"倍速 1.5×\"]'))"));

await clickLabel("列表循环", ".stage");
check("播放模式菜单打开", await until("Boolean(document.querySelector('[role=\"menu\"]'))"));
await clickText("随机播放", "[role='menuitem']");
check("播放模式切到随机", await until("Boolean(document.querySelector('.stage [aria-label=\"随机播放\"]'))"));

await clickLabel("更多", ".stage");
await until("Boolean(document.querySelector('[role=\"menu\"]'))");
await clickText("下载音频", "[role='menuitem']");
check("下载入口给出提示", await until("document.body.innerText.includes('已添加下载任务')", 4000));

await clickText("队列 · 4", "button, [role='tab']", ".stage");
check(
  "舞台队列面板 4 条",
  await until("document.querySelectorAll('.stage .qrow').length === 4", 4000),
  String(await countOf(".stage .qrow")),
);

/* ── 2. 队列页 ───────────────────────────────────── */
console.log("\n▸ 队列页");
await openRoute("/queue");
await until("document.querySelectorAll('.row').length > 0");
check("队列初始 4 条", (await countOf(".row")) === 4, String(await countOf(".row")));

await clickLabel("播放 纸飞机");
check(
  "行内播放切换当前曲目",
  await until("document.querySelector('.stage-title')?.textContent.trim() === '纸飞机'", 5000),
  await textOf(".stage-title"),
);

await evaluate(`(() => {
  const row = [...document.querySelectorAll('.row')].find(el => el.getBoundingClientRect().height > 0);
  const el = row?.querySelector('[aria-label="移除"]');
  if (!el) return false;
  el.click();
  return true;
})()`);
check(
  "移除一行后剩 3 条",
  await until("document.querySelectorAll('.row').length === 3", 4000),
  String(await countOf(".row")),
);

await clickText("清空队列", "button");
check("清空确认弹窗", await until("Boolean(document.querySelector('[role=\"dialog\"]'))"));
check("弹窗标题正确", (await dialogTitle()) === "清空播放队列？", await dialogTitle());
await clickText("取消", "button", "[role='dialog']");
check("取消后弹窗关闭", await until("!document.querySelector('[role=\"dialog\"]')"));
check("取消后仍有 3 条", (await countOf(".row")) === 3, String(await countOf(".row")));

await clickText("清空队列", "button");
await until("Boolean(document.querySelector('[role=\"dialog\"]'))");
await clickText("清空队列", "button", "[role='dialog']");
check("确认后队列清空", await until("document.body.innerText.includes('队列已清空')", 4000));
check("空队列无行", (await countOf(".row")) === 0, String(await countOf(".row")));

/* ── 3. 收藏入口 ────────────────────────────────── */
console.log("\n▸ 收藏入口");
await reseed();
await openRoute("/queue");
await until("document.querySelectorAll('.row').length > 0");
await evaluate(`(() => {
  const el = [...document.querySelectorAll('.row [aria-label="收藏到收藏夹"]')].find(el => el.getClientRects().length);
  if (!el) return false;
  el.click();
  return true;
})()`);
check("收藏夹弹窗打开", await until("Boolean(document.querySelector('[role=\"dialog\"]'))", 5000));
check(
  "收藏夹弹窗说明一致",
  await evaluate(
    "document.querySelector('[role=\"dialog\"] .modal-desc')?.textContent.includes('勾选要保存到的收藏夹') ?? false",
  ),
);
await pressEscape();
check("收藏弹窗 Esc 关闭", await until("!document.querySelector('[role=\"dialog\"]')"));

/* ── 4. 登录弹窗 ────────────────────────────────── */
console.log("\n▸ 登录弹窗");
await openRoute("/library");
check("未登录态出现登录按钮", await until("document.body.innerText.includes('登录后查看我的音乐')"));
await clickText("登录", "button");
check("登录弹窗打开", await until("Boolean(document.querySelector('[role=\"dialog\"]'))"));
check("登录弹窗标题", (await dialogTitle()) === "登录 lili", await dialogTitle());
check(
  "密码登录页签存在",
  await evaluate("Boolean(document.querySelector('[role=\"tab\"]')) && document.body.innerText.includes('密码登录')"),
);
await clickText("密码登录", "[role='tab']");
check(
  "密码表单出现",
  await until(
    "Boolean(document.querySelector('[aria-label=\"账号\"]')) && Boolean(document.querySelector('[aria-label=\"密码\"]'))",
    4000,
  ),
);
await pressEscape();
check("登录弹窗 Esc 关闭", await until("!document.querySelector('[role=\"dialog\"]')"));

/* ── 5. 设置页签与开关 ─────────────────────────── */
console.log("\n▸ 设置页签");
await openRoute("/settings");
await until("Boolean(document.querySelector('.set-nav'))");
check("设置 6 个分类", (await countOf(".set-nav button")) === 6, String(await countOf(".set-nav button")));

const SETTING_STEPS = [
  ["播放", "播放偏好"],
  ["下载与本地", "下载与本地工具"],
  ["快捷键", null],
  ["高级", "网络代理"],
  ["关于", "关于 lili"],
  ["常规", "外观与显示"],
];
for (const [label, heading] of SETTING_STEPS) {
  await clickText(label, "button", ".set-nav");
  await until(
    `document.querySelector('.set-nav [aria-current="true"]')?.textContent?.trim() === ${JSON.stringify(label)}`,
    3000,
  );
  const current = await evaluate(`document.querySelector('.set-nav [aria-current="true"]')?.textContent?.trim() ?? ""`);
  check(`设置切到「${label}」`, current === label, current);
  if (heading) {
    check(
      `「${label}」内容标题`,
      await evaluate(`document.querySelector('.set-wrap')?.innerText.includes(${JSON.stringify(heading)}) ?? false`),
    );
  } else {
    check(
      `「${label}」内容非空`,
      await evaluate(`(document.querySelector('.set-wrap')?.innerText.trim().length ?? 0) > 40`),
    );
  }
}

const switchBefore = await evaluate(
  `document.querySelector('[role="switch"][aria-label="显示搜索历史"]')?.getAttribute('aria-checked') ?? ""`,
);
await clickLabel("显示搜索历史");
check(
  "设置开关可切换",
  await until(
    `document.querySelector('[role="switch"][aria-label="显示搜索历史"]')?.getAttribute('aria-checked') !== ${JSON.stringify(switchBefore)}`,
    3000,
  ),
);
await clickLabel("显示搜索历史");

cleanup();
if (failures.length) {
  console.error(`\n✖ ${failures.length} 项交互失败`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log("\n✔ 交互回归通过");
