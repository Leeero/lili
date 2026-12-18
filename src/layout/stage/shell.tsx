import { useEffect, type ReactNode } from "react";

import { usePlayList } from "@/store/play-list";
import { useStageUi } from "@/store/stage-ui";

import { StageRail } from "./rail";
import { StageView } from "./stage";
import { StageStrip } from "./strip";
import { StageTopbar } from "./topbar";

import "./stage-shell.css";

/**
 * 「场灯」主窗口壳层：左轨 + 浏览区 + 常驻舞台。
 *
 * `data-lights` 是灯光契约：
 *   house → 72 / 1fr / 360
 *   work  → 72 / 1fr / 56（舞台换成灯带）
 *   dark  → 舞台独占整窗（左轨与浏览区隐藏）
 * 页面内容仍沿用现有实现；S3 起逐屏替换为舞台样式。
 */
export const StageShell = ({ children }: { children: ReactNode }) => {
  const lights = useStageUi(state => state.lights);
  const togglePlay = usePlayList(state => state.togglePlay);
  const setLights = useStageUi(state => state.setLights);

  // 窄窗自动工作灯：真实窗口最小 1200，这里是防御性联动。
  useEffect(() => {
    let lastWidth = window.innerWidth;
    const apply = () => {
      const width = window.innerWidth;
      // 导航/合成器切换时会短暂读到 0 宽，不能把它当成真实窄窗。
      if (width <= 0) return;
      if (width < 1000 && (lastWidth >= 1000 || lastWidth === width)) {
        if (useStageUi.getState().lights === "house") setLights("work");
      }
      lastWidth = width;
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
  }, [setLights]);

  // 空格播放 / 暂停：输入框与按钮自身消费空格时让路。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) return;
        if (target.closest("button, a, [role='button']")) return;
      }
      event.preventDefault();
      void togglePlay();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay]);

  return (
    <div className="win" data-lights={lights}>
      <StageRail />
      <main className="browse" id="main-content">
        <StageTopbar />
        <div className="browse-body">{children}</div>
      </main>
      <StageView />
      <StageStrip />
    </div>
  );
};
