import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, test } from "vitest";

import { useStageUi } from "@/store/stage-ui";

const read = (file: string) => readFileSync(path.resolve(process.cwd(), file), "utf8");

describe("舞台壳层状态", () => {
  beforeEach(() => {
    useStageUi.setState({ lights: "house", panel: "lyrics", video: false, videoPanel: false, partQuery: "" });
  });

  test("三档灯光是当前会话状态，换歌只收起视频与分P筛选", () => {
    const store = useStageUi.getState();
    store.setLights("dark");
    store.setPanel("queue");
    store.setVideo(true);
    store.setVideoPanel(true);
    store.setPartQuery("第二");

    expect(useStageUi.getState()).toMatchObject({
      lights: "dark",
      panel: "queue",
      video: true,
      videoPanel: true,
      partQuery: "第二",
    });

    useStageUi.getState().resetForTrack();
    expect(useStageUi.getState()).toMatchObject({
      lights: "dark",
      panel: "queue",
      video: false,
      videoPanel: false,
      partQuery: "",
    });
  });

  test("灯光契约写在壳层样式里：场灯 360 / 工作灯 56 / 暗场独占", () => {
    const css = read("src/layout/stage/stage-shell.css");
    expect(css).toContain("grid-template-columns: var(--rail-w) minmax(0, 1fr) var(--stage-w)");
    expect(css).toContain('[data-lights="work"]');
    expect(css).toContain('[data-lights="dark"]');
    expect(css).toContain('.win[data-lights="work"] .strip');
    expect(css).toContain('.win[data-lights="dark"] .rail');
  });

  test("舞台三个面板与视频抽屉都有稳定 DOM 标记", () => {
    const stage = read("src/layout/stage/stage.tsx");
    for (const panel of ["lyrics", "parts", "queue"]) {
      expect(stage, panel).toContain(`data-panel="${panel}"`);
    }
    expect(stage).toContain("video-on");
    expect(stage).toContain("setVideoPanel");
    expect(stage).toContain("展开歌词与队列");
  });

  test("空格播放/暂停与 ⌘K 搜索都接在真实事件上", () => {
    const shell = read("src/layout/stage/shell.tsx");
    const search = read("src/layout/stage/search.tsx");
    expect(shell).toContain('event.code !== "Space"');
    expect(shell).toContain("togglePlay()");
    expect(search).toContain("isSearchShortcut");
  });
});
