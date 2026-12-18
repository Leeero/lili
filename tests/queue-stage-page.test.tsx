import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import QueuePage from "@/pages/queue";

const { queueState } = vi.hoisted(() => ({
  queueState: {
    list: [
      {
        id: "1",
        type: "mv",
        title: "第一首",
        bvid: "BV1",
        cid: "1",
        ownerName: "林深琴房",
        duration: 200,
        source: "online",
      },
      {
        id: "2",
        type: "mv",
        title: "第二首",
        bvid: "BV2",
        cid: "2",
        ownerName: "林深琴房",
        duration: 180,
        source: "online",
      },
    ],
    playId: "1",
    nextId: "2",
    playMode: 2,
    shouldKeepPagesOrderInRandomPlayMode: true,
    isPlaying: true,
  },
}));

vi.mock("@/store/play-list", () => ({
  usePlayList: Object.assign((selector: (state: unknown) => unknown) => selector(queueState), {
    getState: () => ({
      setPlayMode: vi.fn(),
      setShouldKeepPagesOrderInRandomPlayMode: vi.fn(),
      playListItem: vi.fn(),
      addToNext: vi.fn(),
      reorder: vi.fn(),
      delPage: vi.fn(),
      clear: vi.fn(),
    }),
  }),
}));

vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenFavSelectModal: vi.fn() }) } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/queue"]}>
        <QueuePage />
      </MemoryRouter>,
    ),
  );
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("播放队列舞台页", () => {
  test("页头、来源页签、当前行与灯柱", async () => {
    const container = await render();
    expect(container.querySelector(".page-title")?.textContent).toBe("播放队列");
    expect(container.querySelectorAll(".tab")).toHaveLength(3);
    expect(container.querySelectorAll(".row")).toHaveLength(2);
    expect(container.querySelector(".row.is-current .eq")).toBeInTheDocument();
    expect(container.textContent).toContain("随机时保持分P顺序 · 开");
  });
});
