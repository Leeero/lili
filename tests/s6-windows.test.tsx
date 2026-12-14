import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import MiniPlayer from "@/pages/mini-player";
import TrayMenu from "@/pages/tray-menu";

const g = globalThis as unknown as { window: Window & { electron: Record<string, unknown> }; ResizeObserver?: unknown };

g.ResizeObserver = class {
  observe() {}
  disconnect() {}
};
g.window.electron = {
  onTrayMenuSnapshot: (callback: (items: unknown) => void) => {
    callback([
      { type: "info", label: "夏夜的风", enabled: true },
      { type: "separator" },
      { type: "item", action: "toggle", label: "暂停", enabled: true },
      { type: "checkbox", action: "mute", label: "静音", checked: true, enabled: true },
    ]);
    return () => undefined;
  },
  setTrayMenuHeight: vi.fn(),
  closeTrayMenu: vi.fn(),
  triggerTrayMenuAction: vi.fn(),
};

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (node: React.ReactNode) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("S6 独立窗口", () => {
  test("360 宽时迷你播放器使用舞台紧凑布局", async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { value: 360, configurable: true });
    const container = await render(<MiniPlayer />);
    expect(container.querySelector(".mini-stage")).toBeInTheDocument();
    expect(container.textContent).toContain("未在播放");
    Object.defineProperty(window, "innerWidth", { value: originalWidth, configurable: true });
  });

  test("托盘菜单保留菜单语义与勾选态", async () => {
    const container = await render(<TrayMenu />);
    expect(container.querySelector('[role="menu"]')).toBeInTheDocument();
    expect(container.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"]').length).toBe(3);
    expect(container.querySelector('[role="menuitemcheckbox"]')).toHaveAttribute("aria-checked", "true");
    expect(container.querySelector('[role="separator"]')).toBeInTheDocument();
  });
});
