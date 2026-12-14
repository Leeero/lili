import { useCallback, useEffect, useState, type MouseEvent } from "react";

export interface StageMenuAnchor {
  kind: string;
  x: number;
  y: number;
}

/**
 * 舞台 / 左轨的临时菜单锚点。
 *
 * 原型把菜单绝对定位到窗口坐标；这里用 `position: fixed` + 触发按钮的屏幕坐标，
 * 避免舞台上方的滚动容器改变定位基准。点菜单外部或按 Esc 关闭。
 */
export const useStageMenu = () => {
  const [menu, setMenu] = useState<StageMenuAnchor | null>(null);

  const open = useCallback((kind: string, event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenu({ kind, x: Math.round(rect.right + 8), y: Math.round(rect.top) });
  }, []);

  const close = useCallback(() => setMenu(null), []);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".menu")) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [close, menu]);

  return { menu, open, close };
};
