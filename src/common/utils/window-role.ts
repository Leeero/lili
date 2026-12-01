/**
 * 独立窗口（非主窗口）判定。**唯一真源**。
 *
 * 迷你播放器 `#/mini-player` 与托盘菜单 `#/tray-menu` 都是独立的 JS 上下文：
 * - 不持有 audio（否则托盘切歌会出现双声道）；
 * - 不上报播放状态（它们的 store 是空的，推上去会把主进程里真实的播放状态覆盖成「未在播放」）；
 * - 不响应播放命令与全局快捷键。
 *
 * 判断依据是 hash 里的路由名 —— Electron 用 `loadFile(..., { hash })` 打开这些窗口，
 * 三条独立上下文因此可以靠路由区分。新增独立窗口时**只改这里**。
 */
export const isMiniPlayerWindow = () => window.location.hash.includes("mini-player");

export const isTrayMenuWindow = () => window.location.hash.includes("tray-menu");

/** 除主窗口以外的所有渲染上下文 */
export const isAuxiliaryWindow = () => isMiniPlayerWindow() || isTrayMenuWindow();
