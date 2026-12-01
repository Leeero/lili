declare global {
  /**
   * 托盘 / 菜单栏菜单项的动作标识。
   *
   * 主进程与渲染端共用的唯一枚举：macOS 自绘菜单把 id 回传给主进程，
   * 主进程用白名单校验后派发到具体回调（见 electron/windows/shell-menu.ts）。
   */
  type TrayMenuActionId =
    | "toggle-play"
    | "prev"
    | "next"
    | "volume-up"
    | "volume-down"
    | "toggle-mute"
    | "favorite"
    | "toggle-mini-mode"
    | "toggle-main-window"
    | "open-settings"
    | "quit";

  /**
   * 一条菜单项。
   *
   * 由 `buildShellMenuModel(status)` 生成，是两端共用的纯数据形态：
   * Windows/Linux 的原生托盘菜单与 macOS 的自绘菜单都从它派生，
   * 条目顺序、文案、勾选态因此不会漂移。
   */
  interface TrayMenuItemModel {
    type: "normal" | "separator" | "checkbox";
    label: string;
    /** 缺省表示信息行（当前曲目）或分隔线，不可点击 */
    action?: TrayMenuActionId;
    enabled: boolean;
    checked: boolean;
  }
}

export {};
