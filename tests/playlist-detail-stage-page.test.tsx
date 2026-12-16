import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import type { Track } from "@/domain/track";
import type { CollectionDetailConfig } from "@/pages/video-collection/detail/types";

import { CollectionType } from "@/common/constants/collection";
import { CollectionDetail } from "@/pages/video-collection/detail/collection-detail";

vi.mock("@/store/play-list", () => ({
  usePlayList: Object.assign(
    (selector: (state: unknown) => unknown) => selector({ list: [], playId: undefined, isPlaying: false }),
    { getState: () => ({ play: vi.fn(), addToNext: vi.fn(), addList: vi.fn(), togglePlay: vi.fn() }) },
  ),
}));

vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenFavSelectModal: vi.fn() }) } }));

const tracks: Track[] = [
  {
    id: "bilibili-video:BV1",
    source: "bilibili-video",
    title: "第一首",
    cover: "a.jpg",
    creator: { id: "1", name: "林深琴房" },
    duration: 200,
    sourceRef: { bvid: "BV1", aid: "1", cid: "1" },
  },
  {
    id: "bilibili-video:BV2",
    source: "bilibili-video",
    title: "第二首",
    cover: "b.jpg",
    creator: { id: "1", name: "林深琴房" },
    duration: 180,
    sourceRef: { bvid: "BV2", aid: "2", cid: "2" },
  },
];

const config: CollectionDetailConfig<Track, { title: string }> = {
  collectionType: CollectionType.Favorite,
  fetchInfo: async () => ({ title: "我的收藏夹" }),
  listStrategy: { kind: "client", fetchAll: async () => tracks },
  adaptToTrack: track => track,
  entryKey: track => track.id,
  orderOptions: [
    { key: "mtime", label: "最近收藏" },
    { key: "view", label: "最多播放" },
  ],
  header: () => ({ title: "我的收藏夹", desc: "一些歌", cover: "cover.jpg", mediaCount: 2, attr: 0 }),
  menuItems: () => [],
};

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (detailConfig: CollectionDetailConfig<Track, { title: string }> = config) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/collection/1?type=11"]}>
        <CollectionDetail id="1" config={detailConfig} />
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

describe("播放列表详情舞台页", () => {
  test("页头、标签、工具条与曲目行", async () => {
    const container = await render();
    await vi.waitFor(() => expect(container.textContent).toContain("第一首"));

    expect(container.querySelector(".pl-title")?.textContent).toBe("我的收藏夹");
    expect(container.textContent).toContain("收藏夹");
    expect(container.textContent).toContain("公开");
    expect(container.textContent).toContain("2 首");
    expect(container.querySelectorAll(".row")).toHaveLength(2);
    expect(container.querySelector(".pl-desc")?.textContent).toContain("一些歌");
  });

  test("首屏列表失败：保留页头并显示错误块与重试", async () => {
    let calls = 0;
    const failing: CollectionDetailConfig<Track, { title: string }> = {
      ...config,
      listStrategy: {
        kind: "client",
        fetchAll: async () => {
          calls += 1;
          throw new Error("boom");
        },
      },
    };

    const container = await render(failing);
    await vi.waitFor(() => expect(container.textContent).toContain("播放列表读取失败"));

    expect(container.querySelector(".pl-title")?.textContent).toBe("我的收藏夹");
    expect(container.textContent).not.toContain("这个播放列表是空的");

    const retry = [...container.querySelectorAll("button")].find(button => button.textContent?.includes("重新加载"));
    expect(retry).toBeTruthy();
    await act(async () => retry?.click());
    await vi.waitFor(() => expect(calls).toBeGreaterThanOrEqual(2));
  });
});
