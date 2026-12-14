import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import Chart from "@/pages/chart";

vi.mock("@/service/music-comprehensive-web-rank", () => ({
  getMusicComprehensiveWebRank: vi.fn(async () => ({
    code: 0,
    data: {
      list: [
        {
          music_title: "第一首",
          author: "歌手甲",
          cover: "a.jpg",
          related_archive: { bvid: "BV1", aid: "1", cid: "c1", duration: 200 },
        },
        {
          music_title: "第二首",
          author: "歌手乙",
          cover: "b.jpg",
          related_archive: { bvid: "BV2", aid: "2", cid: "c2", duration: 180 },
        },
      ],
    },
  })),
}));

vi.mock("@/store/play-list", () => ({
  usePlayList: Object.assign(
    (selector: (state: unknown) => unknown) => selector({ list: [], playId: undefined, isPlaying: false }),
    {
      getState: () => ({ playList: vi.fn(), play: vi.fn(), addToNext: vi.fn(), addList: vi.fn(), togglePlay: vi.fn() }),
    },
  ),
}));

vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: null }),
}));

vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (node: React.ReactNode) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(<MemoryRouter initialEntries={["/chart"]}>{node}</MemoryRouter>));
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("音乐榜单舞台页", () => {
  test("页头、名次与行列表按原型渲染", async () => {
    const container = await render(<Chart />);
    await vi.waitFor(() => expect(container.textContent).toContain("第一首"));

    expect(container.querySelector(".page-title")?.textContent).toBe("音乐榜单");
    expect(container.querySelectorAll(".row")).toHaveLength(2);
    expect(container.querySelector(".rank")?.textContent).toBe("1");
    expect(container.querySelectorAll(".seg button")).toHaveLength(3);
    expect(container.textContent).toContain("播放全部 2 首");
  });

  test("切换到网格视图后显示瓦片", async () => {
    const container = await render(<Chart />);
    await vi.waitFor(() => expect(container.textContent).toContain("第一首"));

    const grid = container.querySelectorAll(".seg button")[1] as HTMLButtonElement;
    await act(async () => grid.click());
    expect(container.querySelectorAll(".tile")).toHaveLength(2);
  });
});
