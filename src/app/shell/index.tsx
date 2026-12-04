import type { ReactNode } from "react";
import { useEffect } from "react";

import clx from "classnames";

import { resolveShellLayout, type ShellChrome } from "./model";

import "./shell-4188.css";

interface AppShellProps {
  chrome?: ShellChrome;
  sidebar?: ReactNode;
  topbar?: ReactNode;
  player?: ReactNode;
  queueDrawer?: ReactNode;
  mobileNav?: ReactNode;
  queueOpen?: boolean;
  children: ReactNode;
}

export const AppShell = ({
  chrome = "default",
  sidebar,
  topbar,
  player,
  queueDrawer,
  mobileNav,
  queueOpen = false,
  children,
}: AppShellProps) => {
  const layout = resolveShellLayout(chrome);
  const immersive = chrome === "immersive";

  // 窗口从托盘菜单重新显示时（hide → show + focus），窗口成为 key window 后 Chromium
  // 会把焦点落到文档第一个可聚焦元素，即下面这个跳转链接 —— 它不是用户选中的，
  // 按 Enter 还会意外跳转；:focus 样式则把它滑到左上角、压住窗口控制区。
  // 关键在于真实事件顺序：window 的 focus 先到（此时 activeElement 还是 body），
  // 链接的 focusin 随后才由 Chromium 补上，所以必须推迟一个任务再检查。
  // 键盘用户按 Tab 到达这里时窗口早已有焦点，不会触发 window focus，故不受影响。
  useEffect(() => {
    let pending = 0;

    const dropStrayFocus = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.classList.contains("shell4188-skip-link")) {
        active.blur();
      }
    };

    const onWindowFocus = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(dropStrayFocus, 0);
    };

    window.addEventListener("focus", onWindowFocus);
    return () => {
      window.removeEventListener("focus", onWindowFocus);
      window.clearTimeout(pending);
    };
  }, []);

  return (
    <div className={clx("shell4188", queueOpen && !immersive && "is-queue-open", immersive && "is-immersive")}>
      <a href="#main-content" className="shell4188-skip-link">
        跳转到主要内容
      </a>
      {!immersive && sidebar}
      {layout.hasTopbar && <header className="shell4188-topbar">{topbar}</header>}
      <main id="main-content" tabIndex={-1} className="shell4188-content">
        <div className={clx("shell4188-content-inner", !layout.contentInset && "is-full-bleed")}>{children}</div>
      </main>
      {queueOpen && !immersive && queueDrawer}
      {layout.hasPlayer && (
        <section aria-label="播放器" className="shell4188-player">
          {player}
        </section>
      )}
      {!immersive && mobileNav}
    </div>
  );
};
