import type { MenuItemConstructorOptions } from "electron";

/**
 * 菜单栏（macOS）/ 托盘（Windows、Linux）共用的菜单内容。
 *
 * 分两层：
 * - `buildShellMenuModel` 只产出**纯数据**（动作 id + 文案 + 状态，类型见
 *   shared/types/tray-menu.d.ts），可跨进程序列化，macOS 自绘菜单窗口直接渲染它；
 * - `buildShellMenuTemplate` 在其上接 Electron 的 click，供 Windows/Linux 的原生托盘菜单使用。
 *
 * 单一真源：两端的条目、顺序、启用态、勾选态只在这里定义，行为由
 * tests/shell-menu.test.ts 契约钉住：
 * - 播放状态会反映在标签与勾选态上（播放/暂停、静音、当前歌名）
 * - 未播放时不提供收藏入口（没有可收藏的对象）
 */
export interface ShellMenuActions {
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeUp: () => void;
  onVolumeDown: () => void;
  onToggleMute: () => void;
  onFavorite: () => void;
  onToggleMiniMode: () => void;
  onToggleMainWindow: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
}

/** 动作 id 白名单。主进程用它校验渲染端回传的 id，防止任意命令注入。 */
export const SHELL_MENU_ACTION_IDS: readonly TrayMenuActionId[] = [
  "toggle-play",
  "prev",
  "next",
  "volume-up",
  "volume-down",
  "toggle-mute",
  "favorite",
  "toggle-mini-mode",
  "toggle-main-window",
  "open-settings",
  "quit",
];

const ACTION_KEY: Record<TrayMenuActionId, keyof ShellMenuActions> = {
  "toggle-play": "onTogglePlay",
  prev: "onPrev",
  next: "onNext",
  "volume-up": "onVolumeUp",
  "volume-down": "onVolumeDown",
  "toggle-mute": "onToggleMute",
  favorite: "onFavorite",
  "toggle-mini-mode": "onToggleMiniMode",
  "toggle-main-window": "onToggleMainWindow",
  "open-settings": "onOpenSettings",
  quit: "onQuit",
};

const MAX_MENU_TITLE_LENGTH = 32;

const truncateTitle = (title: string) =>
  title.length > MAX_MENU_TITLE_LENGTH ? `${title.slice(0, MAX_MENU_TITLE_LENGTH - 1)}…` : title;

const separator = (): TrayMenuItemModel => ({ type: "separator", label: "", enabled: false, checked: false });

export const buildShellMenuModel = (status: PlayerStatusSnapshot): TrayMenuItemModel[] => {
  const hasCurrentTrack = Boolean(status.title);
  const currentTrackLabel = hasCurrentTrack
    ? truncateTitle(status.artist ? `${status.title} - ${status.artist}` : (status.title as string))
    : "未在播放";

  return [
    { type: "normal", label: currentTrackLabel, enabled: false, checked: false },
    separator(),
    {
      type: "normal",
      label: status.isPlaying ? "暂停" : "播放",
      action: "toggle-play",
      enabled: true,
      checked: false,
    },
    { type: "normal", label: "上一曲", action: "prev", enabled: true, checked: false },
    { type: "normal", label: "下一曲", action: "next", enabled: true, checked: false },
    separator(),
    { type: "normal", label: "增大音量", action: "volume-up", enabled: true, checked: false },
    { type: "normal", label: "减小音量", action: "volume-down", enabled: true, checked: false },
    { type: "checkbox", label: "静音", action: "toggle-mute", enabled: true, checked: status.isMuted },
    separator(),
    {
      type: "normal",
      label: "收藏当前歌曲…",
      action: "favorite",
      enabled: hasCurrentTrack,
      checked: false,
    },
    { type: "normal", label: "迷你播放器", action: "toggle-mini-mode", enabled: true, checked: false },
    { type: "normal", label: "显示/隐藏主界面", action: "toggle-main-window", enabled: true, checked: false },
    separator(),
    { type: "normal", label: "设置…", action: "open-settings", enabled: true, checked: false },
    { type: "normal", label: "退出 lili", action: "quit", enabled: true, checked: false },
  ];
};

/**
 * 把动作 id 解析成真正的回调。
 *
 * 原生托盘菜单（template）与自绘菜单（IPC 回传 id）共用这一份映射，
 * 避免两处各写一张表而漂移。
 */
export const resolveShellMenuAction = (actions: ShellMenuActions, actionId: TrayMenuActionId) =>
  actions[ACTION_KEY[actionId]];

export const buildShellMenuTemplate = (
  status: PlayerStatusSnapshot,
  actions: ShellMenuActions,
): MenuItemConstructorOptions[] => {
  return buildShellMenuModel(status).map(item => {
    if (item.type === "separator") {
      return { type: "separator" as const };
    }

    const template: MenuItemConstructorOptions = { label: item.label, enabled: item.enabled };

    if (item.type === "checkbox") {
      template.type = "checkbox";
      template.checked = item.checked;
    }

    if (item.action) {
      template.click = resolveShellMenuAction(actions, item.action);
    }

    return template;
  });
};
