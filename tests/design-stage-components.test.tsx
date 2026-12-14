import { act } from "react";
import { createRoot } from "react-dom/client";

import { afterEach, describe, expect, test, vi } from "vitest";

import {
  StageCover,
  StageMenu,
  StageModal,
  StageRows,
  StageSkeleton,
  StageState,
  StageSwitch,
  StageTabs,
  normalizeTint,
  tintStyle,
  type StageTrack,
} from "@/ui/stage";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (node: React.ReactNode) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(node));
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

const track = (overrides: Partial<StageTrack> = {}): StageTrack => ({
  id: "t1",
  title: "夏夜的风",
  creator: "林深琴房",
  hue: 210,
  seed: 1,
  duration: 242,
  ...overrides,
});

describe("stage 基础组件合同", () => {
  test("页签用 aria-selected，开关用 role=switch 与 aria-checked", async () => {
    const onChange = vi.fn();
    const onToggle = vi.fn();
    const container = await render(
      <>
        <StageTabs
          items={[
            { key: "lyrics", label: "歌词" },
            { key: "queue", label: "队列", count: 18 },
          ]}
          active="lyrics"
          onChange={onChange}
        />
        <StageSwitch label="随机时保持分P顺序" checked onChange={onToggle} />
      </>,
    );

    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    expect(container.querySelector('[role="tablist"]')).toBeInTheDocument();

    const toggle = container.querySelector('[role="switch"]');
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await act(async () => (toggle as HTMLButtonElement).click());
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  test("列表行区分当前、失效与本地文件，并保留真实动作语义", async () => {
    const onAction = vi.fn();
    const container = await render(
      <StageRows
        tracks={[
          track(),
          track({ id: "t2", title: "失效条目", invalid: true }),
          track({ id: "t3", title: "本地文件", src: "local" }),
        ]}
        currentId="t1"
        playing
        rowProps={{ onAction }}
      />,
    );

    const rows = Array.from(container.querySelectorAll(".row"));
    expect(rows[0]).toHaveClass("is-current");
    expect(rows[0].querySelector(".eq")).toBeInTheDocument();
    expect(rows[0].querySelector('[aria-label="暂停 夏夜的风"]')).toBeInTheDocument();
    expect(rows[1]).toHaveClass("is-invalid");
    expect(rows[1].querySelector(".row-play")).not.toBeInTheDocument();

    const localActions = Array.from(rows[2].querySelectorAll(".row-actions button")).map(button =>
      button.getAttribute("aria-label"),
    );
    expect(localActions).not.toContain("收藏到收藏夹");
    expect(localActions).not.toContain("下载音频");
    const next = rows[0].querySelector('[aria-label="下一首播放"]') as HTMLButtonElement;
    await act(async () => next.click());
    expect(onAction).toHaveBeenCalledWith("next", expect.objectContaining({ id: "t1" }));
  });

  test("状态块与骨架屏使用真实语义", async () => {
    const container = await render(
      <>
        <StageState kind="error" title="加载失败" desc="网络似乎断开了。" />
        <StageState kind="empty" title="还没有收藏" />
        <StageSkeleton rows={3} />
        <StageSkeleton kind="tiles" />
      </>,
    );

    expect(container.querySelector('[role="alert"]')).toHaveTextContent("加载失败");
    expect(container.querySelector('[role="status"]')).toHaveTextContent("还没有收藏");
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(2);
    expect(container.querySelectorAll(".sk-row")).toHaveLength(3);
  });

  test("菜单、弹窗与封面保留可访问名称", async () => {
    const container = await render(
      <>
        <StageMenu
          label="更多"
          items={[
            { key: "download", label: "下载音频", icon: "download" },
            { key: "disabled", label: "不可用项", disabled: true },
            { type: "separator" },
          ]}
        />
        <StageModal title="从队列移除" desc="不会删除收藏。" actions={<button type="button">移除</button>} />
        <StageCover alt="无题" noCover />
        <StageCover alt="夏夜的风" hue={210} seed={2} />
      </>,
    );

    expect(container.querySelector('[role="menu"]')).toHaveAttribute("aria-label", "更多");
    expect(container.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    expect(container.querySelector('[role="menuitem"][disabled]')).toBeInTheDocument();
    expect(container.querySelector('[role="separator"]')).toBeInTheDocument();

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleName("从队列移除");

    const covers = container.querySelectorAll('[role="img"]');
    expect(covers[0]).toHaveAttribute("aria-label", "无题：无封面");
    expect(covers[1]).toHaveAttribute("data-shape", "2");
  });

  test("取色失败回退到色相 212 / 饱和度 20%，取色结果写为 CSS 变量", () => {
    expect(normalizeTint(null)).toEqual({ h: 212, s: 20, l: 55 });
    expect(normalizeTint({ h: 380, s: 80, l: 80 })).toEqual({ h: 20, s: 70, l: 68 });
    expect(tintStyle({ h: 32, s: 62, l: 54 })["--tint"]).toBe("32 62% 54%");
    expect(tintStyle({ h: 32, s: 62, l: 54 })["--tint-rgb"]).toMatch(/^\d+ \d+ \d+$/);
  });
});
