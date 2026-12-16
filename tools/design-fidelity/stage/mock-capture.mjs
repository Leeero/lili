#!/usr/bin/env node
/**
 * 带网络夹具的实现截图采集器（验收用，不改产品代码）。
 *
 * 通过 CDP `Fetch` 拦截 B 站接口，按场景返回原型数据（`mock-data.mjs` 从
 * `prototype/js/data.js` 直接映射），让默认 / 空 / 加载 / 错误 / 未登录态
 * 都能在浏览器里稳定复现，再按参考图命名输出到 `out/mock/`。
 *
 * 用法：
 *   node tools/design-fidelity/stage/mock-capture.mjs --url http://127.0.0.1:4174 \
 *     [--only discover] [--out out/mock] [--widths 1280,1200]
 *
 * 限制：本地音乐 / 下载管理依赖 Electron IPC，不在本采集器覆盖范围。
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  chartFixtures,
  creatorFixtures,
  discoverFixtures,
  libraryFixtures,
  navUser,
  playListSeed,
  playlistFixtures,
  followFixtures,
  downloadsFixture,
  historyExpiredFixtures,
  historyFixtures,
  libraryExpiredFixtures,
  localMusicFixture,
  playlistExpiredFixtures,
  followExpiredFixtures,
  searchFixtures,
  trackFixtures,
  trayFixture,
} from "./mock-data.mjs";

const argOf = name => {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
};
const BASE = (argOf("--url") || "http://localhost:5678").replace(/\/$/, "");
const ONLY = argOf("--only");
const WIDTHS = (argOf("--widths") || "1280,1200").split(",").map(Number);
const OUT = path.resolve(import.meta.dirname, argOf("--out") || "out/mock");
mkdirSync(OUT, { recursive: true });

const CHROME = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
].find(existsSync);
if (!CHROME) {
  console.error("未找到 Chrome / Chromium");
  process.exit(127);
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const discover = discoverFixtures();
const discoverEmpty = discoverFixtures({ empty: true });
const chart = chartFixtures();
const chartEmpty = chartFixtures({ empty: true });
const library = libraryFixtures();
const libraryEmpty = libraryFixtures({ empty: true });
const playlist = playlistFixtures();
const playlistEmpty = playlistFixtures({ empty: true });
const track = trackFixtures();
const search = searchFixtures();
const searchEmpty = searchFixtures({ empty: true });
const follow = followFixtures();
const followEmpty = followFixtures({ empty: true });
const history = historyFixtures();
const historyEmpty = historyFixtures({ empty: true });
const libraryExpired = libraryExpiredFixtures();
const playlistExpired = playlistExpiredFixtures();
const followExpired = followExpiredFixtures();
const historyExpired = historyExpiredFixtures();
const creator = creatorFixtures();
const creatorEmpty = creatorFixtures({ empty: true });
const creatorBlocked = creatorFixtures({ blocked: true });
const tray = trayFixture();
const trayEmpty = trayFixture({ empty: true });
const localMusic = localMusicFixture();
const localMusicEmpty = localMusicFixture({ empty: true });
const downloads = downloadsFixture();
const downloadsEmpty = downloadsFixture({ empty: true });
const localLoading = localMusicFixture({ status: "loading" });
const localError = localMusicFixture({ status: "error" });
const downloadsLoading = downloadsFixture({ status: "loading" });
const downloadsError = downloadsFixture({ status: "error" });
const seedQueue = playListSeed();
const seedEmptyQueue = playListSeed([]);

const SCENARIOS = [
  { id: "discover/default", route: "/", guest: false, data: discover },
  { id: "discover/empty", route: "/", guest: false, data: discoverEmpty },
  { id: "discover/loading", route: "/", guest: false, data: "delay" },
  { id: "discover/error", route: "/", guest: false, data: "fail" },
  { id: "discover/guest", route: "/", guest: true, data: discover },
  { id: "chart/default", route: "/chart", guest: false, data: chart },
  { id: "chart/empty", route: "/chart", guest: false, data: chartEmpty },
  { id: "chart/loading", route: "/chart", guest: false, data: "delay" },
  { id: "chart/error", route: "/chart", guest: false, data: "fail" },
  { id: "chart/guest", route: "/chart", guest: true, data: chart },
  { id: "library/default", route: "/library", guest: false, data: library },
  { id: "library/empty", route: "/library", guest: false, data: libraryEmpty },
  { id: "library/loading", route: "/library", guest: false, data: "delay" },
  { id: "library/error", route: "/library", guest: false, data: "fail" },
  { id: "library/guest", route: "/library", guest: true, data: library },
  { id: "library/expired", route: "/library", guest: false, data: libraryExpired },
  { id: "playlist/default", route: "/collection/2?type=11", guest: false, data: playlist },
  { id: "playlist/empty", route: "/collection/2?type=11", guest: false, data: playlistEmpty },
  { id: "playlist/loading", route: "/collection/2?type=11", guest: false, data: "delay" },
  { id: "playlist/error", route: "/collection/2?type=11", guest: false, data: "fail" },
  { id: "playlist/guest", route: "/collection/2?type=11", guest: true, data: playlist },
  { id: "playlist/expired", route: "/collection/2?type=11", guest: false, data: playlistExpired },
  { id: "track/default", route: "/track/BV1t1xK7", guest: false, data: track },
  { id: "track/loading", route: "/track/BV1t1xK7", guest: false, data: "delay" },
  { id: "track/error", route: "/track/BV1t1xK7", guest: false, data: "fail" },
  { id: "track/guest", route: "/track/BV1t1xK7", guest: true, data: track },
  { id: "track/empty", route: "/track", guest: false, data: "na" },
  { id: "search/default", route: "/search", guest: false, data: search, search: true },
  { id: "search/empty", route: "/search", guest: false, data: searchEmpty, search: true },
  { id: "search/loading", route: "/search", guest: false, data: "delay", search: true },
  { id: "search/error", route: "/search", guest: false, data: "fail", search: true },
  { id: "search/guest", route: "/search", guest: true, data: search, search: true },
  { id: "follow/default", route: "/follow", guest: false, data: follow },
  { id: "follow/empty", route: "/follow", guest: false, data: followEmpty },
  { id: "follow/loading", route: "/follow", guest: false, data: "delay" },
  { id: "follow/error", route: "/follow", guest: false, data: "fail" },
  { id: "follow/guest", route: "/follow", guest: true, data: follow },
  { id: "follow/expired", route: "/follow", guest: false, data: followExpired },
  { id: "history/default", route: "/history", guest: false, data: history },
  { id: "history/empty", route: "/history", guest: false, data: historyEmpty },
  { id: "history/loading", route: "/history", guest: false, data: "delay" },
  { id: "history/error", route: "/history", guest: false, data: "fail" },
  { id: "history/guest", route: "/history", guest: true, data: history },
  { id: "history/expired", route: "/history", guest: false, data: historyExpired },
  { id: "creator/default", route: "/user/100", guest: false, data: creator },
  { id: "creator/empty", route: "/user/100", guest: false, data: creatorEmpty },
  { id: "creator/loading", route: "/user/100", guest: false, data: "delay" },
  { id: "creator/error", route: "/user/100", guest: false, data: "fail" },
  { id: "creator/guest", route: "/user/100", guest: true, data: creator },
  { id: "creator/blocked", route: "/user/100", guest: false, data: creatorBlocked },
  { id: "local/default", route: "/local-music", guest: false, data: "na", fixture: localMusic },
  { id: "local/empty", route: "/local-music", guest: false, data: "na", fixture: localMusicEmpty },
  { id: "local/loading", route: "/local-music", guest: false, data: "na", fixture: localLoading },
  { id: "local/error", route: "/local-music", guest: false, data: "na", fixture: localError },
  { id: "downloads/default", route: "/download-list", guest: false, data: "na", fixture: downloads },
  { id: "downloads/empty", route: "/download-list", guest: false, data: "na", fixture: downloadsEmpty },
  { id: "downloads/loading", route: "/download-list", guest: false, data: "na", fixture: downloadsLoading },
  { id: "downloads/error", route: "/download-list", guest: false, data: "na", fixture: downloadsError },
  { id: "mini/default", route: "/mini-player", guest: false, data: "na", seed: seedQueue, widths: [360], height: 132 },
  {
    id: "mini/empty",
    route: "/mini-player",
    guest: false,
    data: "na",
    seed: seedEmptyQueue,
    widths: [360],
    height: 132,
  },
  {
    id: "tray/default",
    route: "/tray-menu",
    guest: false,
    data: "na",
    seed: seedQueue,
    widths: [268],
    height: 420,
    fixture: tray,
  },
  {
    id: "tray/empty",
    route: "/tray-menu",
    guest: false,
    data: "na",
    seed: seedEmptyQueue,
    widths: [268],
    height: 420,
    fixture: trayEmpty,
  },
  { id: "settings/default", route: "/settings", guest: false, data: library, preload: "library" },
  { id: "settings/guest", route: "/settings", guest: true, data: library },
  { id: "queue/default", route: "/queue", guest: false, data: "na", seed: seedQueue },
  { id: "queue/empty", route: "/queue", guest: false, data: "na", seed: seedEmptyQueue },
];

const rows = ONLY ? SCENARIOS.filter(row => row.id.startsWith(ONLY)) : SCENARIOS;

const debugPort = 9810 + Math.floor(Math.random() * 80);
const child = spawn(CHROME, [
  "--headless=new",
  "--no-sandbox",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1400,900",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=/tmp/lili-mock-${process.pid}`,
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
// 与参考采集一致：停掉骨架 / 动效，否则骨架渐变相位不同会把整屏判成差异。
await send("Emulation.setEmulatedMedia", {
  features: [{ name: "prefers-reduced-motion", value: "reduce" }],
});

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

/* ── 场景状态 / 拦截 ───────────────────────────── */
let scenario = rows[0];
let delayed = [];
const headers = [
  { name: "access-control-allow-origin", value: BASE },
  { name: "access-control-allow-credentials", value: "true" },
  { name: "content-type", value: "application/json" },
];

const json = value => Buffer.from(JSON.stringify(value)).toString("base64");

const respond = url => {
  if (url.includes("/x/web-interface/nav")) return navUser(!scenario.guest);
  if (url.includes("/passport-login/web/cookie/info"))
    return { code: 0, message: "0", ttl: 1, data: { refresh: false, timestamp: 0 } };
  const data = scenario.data;
  if (data === "delay") return "delay";
  if (data === "fail") return "fail";
  if (data === "na") return "fail";
  if (url.includes("/centralization/interface/new/music/banner")) return data.banner;
  if (url.includes("/centralization/interface/new/music")) return data.newMusic;
  if (url.includes("/centralization/interface/music/comprehensive/web/rank")) return data.rank;
  if (url.includes("/x/space/navnum")) return data.navnum;
  if (url.includes("/x/v3/fav/folder/created/list")) return data.created;
  if (url.includes("/x/v3/fav/folder/collected/list")) return data.collected;
  if (url.includes("/x/polymer/web-space/seasons_series_list")) return data.seasons;
  if (url.includes("/x/v3/fav/folder/info")) return data.info;
  if (url.includes("/x/v3/fav/resource/list")) return data.list;
  if (url.includes("/x/web-interface/view")) return data.view;
  if (url.includes("/x/web-interface/wbi/search/type")) {
    return url.includes("bili_user") ? data.user : data.video;
  }
  if (url.includes("/x/relation/relations")) return data.relations;
  if (url.includes("/x/relation/tags")) return data.tags;
  if (url.includes("/x/relation/followings")) return data.followings;
  if (url.includes("/x/web-interface/history/search")) return data.list;
  if (url.includes("/x/space/wbi/acc/info")) return data.info;
  if (url.includes("/x/space/wbi/acc/relation")) return data.relation;
  if (url.includes("/x/relation/stat")) return data.stat;
  if (url.includes("/x/space/setting")) return data.setting;
  if (url.includes("/x/space/wbi/arc/search")) return data.arcs;
  return "fail";
};

const clearDelayed = async () => {
  const ids = delayed.splice(0);
  for (const requestId of ids) {
    try {
      await send("Fetch.failRequest", { requestId, errorReason: "Aborted" });
    } catch {}
  }
};

ws.addEventListener("message", async event => {
  const message = JSON.parse(event.data);
  if (message.method === "Runtime.consoleAPICalled" && message.params?.type === "error") {
    const text = (message.params.args || []).map(a => a.value ?? a.description ?? "").join(" ");
    if (text) console.error("CONSOLE ERROR:", String(text).slice(0, 500));
  }
  if (message.method === "Runtime.exceptionThrown") {
    const detail = message.params?.exceptionDetails;
    console.error(
      "PAGE EXCEPTION:",
      detail?.exception?.description || detail?.text || "unknown",
      JSON.stringify(detail?.stackTrace?.callFrames?.slice(0, 5) ?? []),
    );
  }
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
    const result = respond(request.url);
    if (result === "delay") {
      delayed.push(requestId);
      return;
    }
    if (result === "fail") {
      await send("Fetch.failRequest", { requestId, errorReason: "Failed" });
      return;
    }
    await send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: headers, body: json(result) });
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

/* ── 采集 ─────────────────────────────────────── */
let seq = 0;
let fixtureScript = null;
const installFixture = async fixture => {
  if (fixtureScript) {
    await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: fixtureScript }).catch(() => {});
    fixtureScript = null;
  }
  if (!fixture) return;
  const result = await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__LILI_FIXTURE__ = ${JSON.stringify(fixture)};`,
  });
  fixtureScript = result.identifier;
};
const open = async (route, seed, width, height = 800) => {
  seq += 1;
  await clearDelayed();
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: `${BASE}/?mock=${seq}` });
  await until("Boolean(document.querySelector('.win'))", 15000);
  const seedValue = seed ?? playListSeed();
  await evaluate(
    `localStorage.setItem('play-list-store', ${JSON.stringify(JSON.stringify(seedValue))});
     localStorage.setItem('play-current-time', '47');
     true`,
  );
  seq += 1;
  await send("Page.navigate", { url: `${BASE}/?mock=${seq}#${route}` });
  await until("Boolean(document.querySelector('.win'))", 15000);
  await until(`location.hash === ${JSON.stringify(route)}`, 5000);
};

console.log(`▸ 夹具采集 ${rows.length} 个场景 × ${WIDTHS.length} 宽度 → ${path.relative(process.cwd(), OUT)}`);
let count = 0;
/** 支持 `--only` 多次采集：保留其它场景已记录的矩形。 */
const rects = (() => {
  try {
    return JSON.parse(readFileSync(path.join(OUT, "rects.json"), "utf8"));
  } catch {
    return {};
  }
})();
for (const width of WIDTHS) {
  for (const row of rows) {
    scenario = row;
    if (row.widths && !row.widths.includes(width) && !(row.widths.length === 1 && width === WIDTHS[0])) continue;
    const targetWidth = row.widths ? row.widths[0] : width;
    await installFixture(row.fixture);
    await open(row.route, row.seed, targetWidth, row.height ?? 800);
    const isQueue = row.id.startsWith("queue/");
    if (row.data === "delay") {
      await sleep(1200);
    } else if (isQueue) {
      await until("Boolean(document.querySelector('.row, .state'))", 8000);
      await sleep(300);
    } else if (row.id.endsWith("/error")) {
      await until("document.body.innerText.includes('加载失败') || Boolean(document.querySelector('.state'))", 8000);
      await sleep(200);
    } else if (row.id.endsWith("/empty")) {
      await until("Boolean(document.querySelector('.state'))", 8000);
      await sleep(200);
    } else if (row.id.startsWith("settings/")) {
      if (row.preload === "library") {
        await evaluate("location.hash = '#/library'; true");
        await until("Boolean(document.querySelector('.tile-title, .state'))", 10000);
        await sleep(500);
        await evaluate("location.hash = '#/settings'; true");
      }
      await until("Boolean(document.querySelector('.set-nav'))", 10000);
      await sleep(400);
    } else if (row.id.startsWith("local/") || row.id.startsWith("downloads/")) {
      await until("Boolean(document.querySelector('.row, .state, .page-head, .sk'))", 10000);
      await sleep(400);
    } else if (row.id.startsWith("mini/") || row.id.startsWith("tray/")) {
      await until("Boolean(document.querySelector('.mini-stage, .trayMenuPanel'))", 10000);
      if (row.id === "mini/default") {
        await evaluate(`(() => {
          const channel = new BroadcastChannel("play-list-store-sync-channel");
          channel.postMessage({
            from: "main",
            state: {
              isSingle: false,
              title: "夏夜的风",
              artist: "林深琴房",
              cover: "",
              playId: "t1",
              isPlaying: true,
              currentTime: 47,
              playMode: 2,
              duration: 214,
            },
            ts: Date.now(),
          });
          return true;
        })()`);
      }
      await sleep(400);
    } else if (row.id.startsWith("creator/")) {
      await until("Boolean(document.querySelector('.cr-head, .state, .sk, .skeleton'))", 10000);
      await sleep(500);
    } else if (row.id.startsWith("history/")) {
      await until("Boolean(document.querySelector('.row, .state, .sk, .skeleton'))", 10000);
      await sleep(400);
    } else if (row.id.startsWith("follow/")) {
      await until("Boolean(document.querySelector('.creator-card, .state, .sk, .skeleton'))", 10000);
      await sleep(400);
    } else if (row.search) {
      await evaluate("document.querySelector('.search-in')?.focus(); true");
      await send("Input.insertText", { text: "夏夜的风" });
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      // 确认搜索词已进入页面（否则截到的是引导态而不是结果 / 骨架）。
      await until("document.body.innerText.includes('「夏夜的风」')", 6000);
      await until("Boolean(document.querySelector('.row, .sk, .skeleton'))", 6000);
      await sleep(400);
    } else if (row.id.startsWith("track/")) {
      await until("Boolean(document.querySelector('.td-head, .state, .sk, .skeleton'))", 10000);
      await sleep(400);
    } else if (row.id.startsWith("playlist/")) {
      await until("Boolean(document.querySelector('.pl-head, .state, .sk, .skeleton'))", 10000);
      await sleep(400);
    } else if (row.id.startsWith("library/")) {
      await until("Boolean(document.querySelector('.tile, .state, .sk, .skeleton'))", 10000);
      await sleep(400);
    } else if (row.id.endsWith("/guest")) {
      await until("Boolean(document.querySelector('.guest-bar, .state, .row'))", 8000);
      await sleep(300);
    } else {
      await until("Boolean(document.querySelector('.hero, .row, .page-head'))", 10000);
      await sleep(400);
    }
    await send("Page.bringToFront");
    const artRects = await evaluate(`(() => {
      const selector = ".stage-cover, .cover, .avatar, .row-cover, .pl-cover-wrap, .cr-banner, .mini-cover";
      return [...document.querySelectorAll(selector)].map(el => {
        const r = el.getBoundingClientRect();
        return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
      }).filter(([, , w, h]) => w > 8 && h > 8);
    })()`);
    const name = `${row.id.replace(/\//g, "__")}__${targetWidth}.png`;
    const shot = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.join(OUT, name), Buffer.from(shot.data, "base64"));
    rects[name] = artRects;
    count += 1;
    console.log(`  · ${name}`);
  }
}

writeFileSync(path.join(OUT, "rects.json"), JSON.stringify(rects, null, 1));
cleanup();
console.log(`▸ 完成：${count} 张`);
