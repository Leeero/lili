import type { Rectangle } from "electron";

import { app, BrowserWindow, screen } from "electron";
import isDev from "electron-is-dev";
import log from "electron-log";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { channel } from "../ipc/channel";
import { getPlayerStatus } from "../ipc/player-status";
import { onTrustedIpc } from "../security/ipc";
import { isTrustedAppNavigation } from "../security/validation";
import {
  buildShellMenuModel,
  resolveShellMenuAction,
  SHELL_MENU_ACTION_IDS,
  type ShellMenuActions,
} from "./shell-menu";

/**
 * macOS 菜单栏的自绘菜单窗口。
 *
 * 为什么不用原生菜单：macOS 的原生全屏应用独占一个 Space，Electron 的托盘 NSMenu
 * 空间归属跟随本应用，别的应用全屏时菜单留在原 Space —— 点击只高亮、不出现。
 * 实测加 `visibleOnFullScreen` 锚点窗口也无效，此路不通。
 *
 * 跨全屏的两个硬条件（Electron v38 源码核实）：
 * 1. 窗口必须是 NSPanel（`type: "panel"`）：`Show()` 对普通窗口会先
 *    `activateIgnoringOtherApps:YES` 激活应用 → macOS 把 Space 切回本应用桌面，
 *    用户被踢出全屏；panel「获得键盘焦点但不激活应用」（Spotlight 同款机制）。
 * 2. macOS 10.14 起 Apple 禁止常规应用的窗口浮在全屏应用之上，进程必须处于
 *    UIElement（无 Dock 图标）状态。因此点开菜单时若 lili 非前台，临时
 *    `app.dock.hide()`，收起时 `app.dock.show()`（此时 lili 非活跃，DockShow 只做
 *    进程类型转换、不激活应用，不打扰当前应用）。lili 在前台时跳过切换：
 *    此时菜单不需要跨全屏，且切换会让 Dock 图标与应用菜单栏闪烁。
 *
 * 菜单的视觉与键盘行为自己实现（见 src/pages/tray-menu）。
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** 菜单内容宽度（不含阴影留白） */
const CONTENT_WIDTH = 240;
/**
 * 透明留白：CSS 阴影画在内容之外，窗口必须比内容大一圈。
 *
 * 阴影的外沿必须 ≤ 这个值（页面侧按 13px 预算画）：溢出的部分会被窗口边界裁成
 * 一道硬边，整圈留白看上去就是一层半透明底色，而不是阴影。
 */
const SHADOW_PAD = 14;
/** 内容顶端与菜单栏图标底部的间距 */
const ANCHOR_GAP = 6;
const FALLBACK_CONTENT_HEIGHT = 336;
const MIN_CONTENT_HEIGHT = 96;
const MAX_CONTENT_HEIGHT = 760;
/** 失焦隐藏后，短时间内的点击视为「关闭」而不是「重新打开」 */
const REOPEN_GUARD_MS = 260;

let menuWindow: BrowserWindow | null = null;
let contentHeight = FALLBACK_CONTENT_HEIGHT;
let currentActions: ShellMenuActions | null = null;
let lastHideAt = 0;
let ignoreBlurUntil = 0;
/** 菜单打开期间临时隐藏过 Dock（收起时负责恢复） */
let dockHiddenByMenu = false;

const windowSize = () => ({
  width: CONTENT_WIDTH + SHADOW_PAD * 2,
  height: contentHeight + SHADOW_PAD * 2,
});

const computePosition = (anchor: Rectangle) => {
  const display = screen.getDisplayNearestPoint({ x: anchor.x, y: anchor.y });
  const size = windowSize();

  // 内容左右各留 SHADOW_PAD 给阴影，所以内容左沿 = x + SHADOW_PAD
  const idealContentX = anchor.x + anchor.width / 2 - CONTENT_WIDTH / 2;
  const minContentX = display.workArea.x + 4;
  const maxContentX = display.workArea.x + display.workArea.width - CONTENT_WIDTH - 4;
  const contentX = Math.min(Math.max(idealContentX, minContentX), maxContentX);

  return {
    x: Math.round(contentX - SHADOW_PAD),
    y: Math.round(anchor.y + anchor.height + ANCHOR_GAP - SHADOW_PAD),
    width: size.width,
    height: size.height,
  };
};

const ensureMenuWindow = () => {
  if (menuWindow && !menuWindow.isDestroyed()) return menuWindow;

  const indexPath = path.resolve(__dirname, "../dist/web/index.html");

  menuWindow = new BrowserWindow({
    ...windowSize(),
    show: false,
    // NSPanel：Show() 不激活应用（普通窗口会 activateIgnoringOtherApps:YES，
    // macOS 随即把 Space 切回本应用、用户被踢出全屏）；同时 panel 能拿到键盘
    // 焦点（Esc / 上下键可用）、失焦自动收起照常工作
    type: "panel",
    frame: false,
    transparent: true,
    // 透明窗口的系统阴影按矩形绘制，会露出方角；阴影交给 CSS
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    roundedCorners: false,
    acceptFirstMouse: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      webSecurity: true,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: isDev,
    },
  });

  // 跨 Space 的保证：层级抬到菜单级，并声明可在全屏 Space 之上显示。
  // skipTransformProcessType：不能让 Electron 在启动时顺手 DockHide（会常驻隐藏
  // Dock 图标），Dock 的临时隐藏/恢复由 enterMenuDockMode / exitMenuDockMode 管理。
  menuWindow.setAlwaysOnTop(true, "pop-up-menu");
  menuWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });

  menuWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  menuWindow.webContents.on("will-navigate", (event, url) => {
    if (!isTrustedAppNavigation(url, indexPath)) event.preventDefault();
  });

  menuWindow.webContents.on("before-input-event", (event, input) => {
    if ((input.control || input.meta) && input.key.toLowerCase() === "r") {
      event.preventDefault();
    }
  });

  // 点菜单以外的地方关闭。刚 show 时系统可能先给一次 blur，用时间窗挡掉。
  menuWindow.on("blur", () => {
    if (Date.now() < ignoreBlurUntil) return;
    hideTrayMenu();
  });

  menuWindow.webContents.once("did-finish-load", () => {
    log.info("[tray-menu] 渲染页面就绪");
  });
  menuWindow.webContents.on("did-fail-load", (_event, code, desc, failedUrl) => {
    log.error(`[tray-menu] 渲染页面加载失败: ${code} ${desc} ${failedUrl}`);
  });

  menuWindow.loadFile(indexPath, { hash: "tray-menu" });

  return menuWindow;
};

const isTrayMenuVisible = () => Boolean(menuWindow && !menuWindow.isDestroyed() && menuWindow.isVisible());

/**
 * 跨全屏前置条件（见文件头注释第 2 条）：lili 非前台时临时把进程转成 UIElement。
 * 全屏 Space 里 Dock 本来就是自动隐藏的，用户看不到这次切换。
 */
const enterMenuDockMode = () => {
  if (dockHiddenByMenu) return;
  // lili 在前台：菜单不需要跨全屏，且切换进程类型会让 Dock 图标与应用菜单栏闪烁。
  // Electron 的 app 没有 isActive()，用「本应用存在聚焦窗口」作为前台判定（等价）
  if (BrowserWindow.getFocusedWindow()) return;
  if (!app.dock?.isVisible()) return;

  try {
    app.dock.hide();
    dockHiddenByMenu = true;
  } catch (error) {
    log.warn("[tray-menu] 临时隐藏 Dock 失败:", error);
  }
};

const exitMenuDockMode = () => {
  if (!dockHiddenByMenu) return;
  dockHiddenByMenu = false;
  try {
    // lili 非活跃时 DockShow 只做进程类型转换、不会激活应用，不抢当前应用的焦点
    app.dock?.show()?.catch((error: unknown) => log.warn("[tray-menu] 恢复 Dock 失败:", error));
  } catch (error) {
    log.warn("[tray-menu] 恢复 Dock 失败:", error);
  }
};

const hideTrayMenu = () => {
  if (!menuWindow || menuWindow.isDestroyed()) return;
  if (!menuWindow.isVisible()) return;

  lastHideAt = Date.now();
  menuWindow.hide();
  exitMenuDockMode();
};

const showTrayMenu = (anchor: Rectangle, actions: ShellMenuActions) => {
  const win = ensureMenuWindow();
  currentActions = actions;

  win.setBounds(computePosition(anchor));
  win.webContents.send(channel.trayMenu.snapshot, buildShellMenuModel(getPlayerStatus()));

  enterMenuDockMode();
  ignoreBlurUntil = Date.now() + 120;
  // panel 窗口 show 即获得键盘焦点且不激活应用；不能补 focus()（那是激活路径）
  win.show();
  log.info(
    `[tray-menu] shown: visible=${win.isVisible()} allSpaces=${win.isVisibleOnAllWorkspaces()} ` +
      `dockVisible=${app.dock ? app.dock.isVisible() : "n/a"} bounds=${JSON.stringify(win.getBounds())}`,
  );
};

/**
 * 托盘点击入口：已展开则收起；刚收起则忽略（那次点击就是「收起」本身）。
 */
const toggleTrayMenu = (anchor: Rectangle, actions: ShellMenuActions) => {
  log.info(`[tray-menu] toggle: visible=${isTrayMenuVisible()}`);
  if (isTrayMenuVisible()) {
    hideTrayMenu();
    return;
  }
  if (Date.now() - lastHideAt < REOPEN_GUARD_MS) return;
  showTrayMenu(anchor, actions);
};

/** 预热窗口：首点即可展开，不用等渲染进程冷启动 */
const prepareTrayMenu = () => {
  try {
    ensureMenuWindow();
  } catch (error) {
    log.error("[tray-menu] 预热菜单窗口失败:", error);
  }
};

const applyContentHeight = (height: number) => {
  const next = Math.round(Math.min(MAX_CONTENT_HEIGHT, Math.max(MIN_CONTENT_HEIGHT, height)));
  if (!menuWindow || menuWindow.isDestroyed() || next === contentHeight) return;

  contentHeight = next;
  const bounds = menuWindow.getBounds();
  menuWindow.setBounds({ ...bounds, height: next + SHADOW_PAD * 2 });
};

const registerTrayMenuIpc = () => {
  onTrustedIpc(channel.trayMenu.action, (_event, actionId: unknown) => {
    if (typeof actionId !== "string") return;
    if (!SHELL_MENU_ACTION_IDS.includes(actionId as TrayMenuActionId)) {
      log.warn(`[tray-menu] 忽略未知动作 id: ${actionId}`);
      return;
    }

    const actions = currentActions;
    hideTrayMenu();

    if (!actions) return;

    try {
      resolveShellMenuAction(actions, actionId as TrayMenuActionId)();
    } catch (error) {
      log.error(`[tray-menu] 动作执行失败 (${actionId}):`, error);
    }
  });

  onTrustedIpc(channel.trayMenu.resize, (_event, height: unknown) => {
    if (typeof height !== "number" || !Number.isFinite(height)) return;
    applyContentHeight(height);
  });

  onTrustedIpc(channel.trayMenu.close, () => hideTrayMenu());
};

const destroyTrayMenu = () => {
  exitMenuDockMode();
  if (menuWindow && !menuWindow.isDestroyed()) {
    menuWindow.destroy();
  }
  menuWindow = null;
  currentActions = null;
};

export { destroyTrayMenu, hideTrayMenu, isTrayMenuVisible, prepareTrayMenu, registerTrayMenuIpc, toggleTrayMenu };
