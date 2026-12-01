import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { RiCheckLine } from "@remixicon/react";
import clx from "classnames";

import "./tray-menu.css";

/**
 * macOS 菜单栏的自绘菜单窗口内容（`#/tray-menu`）。
 *
 * 为什么是自绘而不是原生 NSMenu：原生托盘菜单无法覆盖其他应用的全屏 Space
 * （机制见 electron/windows/tray-menu.ts 的文件头注释）。窗口侧负责跨 Space，
 * 这里只负责把菜单内容画出来，并补齐原生菜单该有的键盘行为。
 *
 * 数据流是单向的：主进程每次弹出前下发内容快照 → 这里渲染 → 用户点击后只回传
 * 动作 id，由主进程用白名单校验并派发。渲染端拿不到回调，也不持有播放状态。
 */
const TrayMenu = () => {
  const [items, setItems] = useState<TrayMenuItemModel[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => window.electron.onTrayMenuSnapshot(setItems), []);

  // 内容高度上报：窗口高度由主进程按这个值同步（窗口比内容多一圈阴影留白）
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;

    const report = () => {
      window.electron.setTrayMenuHeight(Math.ceil(panel.getBoundingClientRect().height));
    };

    report();

    const observer = new ResizeObserver(report);
    observer.observe(panel);

    return () => observer.disconnect();
  }, [items]);

  // 键盘：Esc 关闭；上下键在可用项之间移动（原生菜单的行为）
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        window.electron.closeTrayMenu();
        return;
      }

      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();

      const focusable = buttonRefs.current.filter((el): el is HTMLButtonElement => Boolean(el && !el.disabled));
      if (focusable.length === 0) return;

      const currentIndex = focusable.indexOf(document.activeElement as HTMLButtonElement);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const nextIndex =
        currentIndex === -1
          ? step === 1
            ? 0
            : focusable.length - 1
          : (currentIndex + step + focusable.length) % focusable.length;

      focusable[nextIndex]?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const activate = useCallback((action?: TrayMenuActionId) => {
    if (!action) return;
    window.electron.triggerTrayMenuAction(action);
  }, []);

  return (
    <div className="trayMenuViewport">
      <div className="trayMenuPanel" ref={panelRef} role="menu" aria-label="lili">
        {items.map((item, index) => {
          if (item.type === "separator") {
            return <div key={`separator-${index}`} className="trayMenuSeparator" role="separator" />;
          }

          const isInfo = !item.action;

          return (
            <button
              // 菜单内容整体替换，用位置做 key 即可
              key={`${item.action ?? "info"}-${index}`}
              ref={el => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role={item.type === "checkbox" ? "menuitemcheckbox" : "menuitem"}
              aria-checked={item.type === "checkbox" ? item.checked : undefined}
              className={clx("trayMenuItem", { "trayMenuItem--info": isInfo })}
              disabled={!item.enabled}
              tabIndex={-1}
              onClick={() => activate(item.action)}
            >
              <span className="trayMenuItemLabel">{item.label}</span>
              {item.type === "checkbox" && item.checked ? <RiCheckLine className="trayMenuCheck" size={14} /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default TrayMenu;
