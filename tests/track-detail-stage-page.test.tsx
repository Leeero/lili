import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import TrackDetail from "@/pages/track-detail";

vi.mock("@/service/web-interface-view", () => ({
  getWebInterfaceView: vi.fn(async () => ({
    code: 0,
    data: {
      bvid: "BV1",
      aid: 1,
      videos: 2,
      tid: 1,
      tname: "原创音乐",
      copyright: 1,
      pic: "cover.jpg",
      title: "夏夜的风",
      pubdate: 1_760_000_000,
      ctime: 1_760_000_000,
      desc: "一首夏夜的歌。",
      desc_v2: null,
      duration: 400,
      owner: { mid: 7, name: "林深琴房", face: "" },
      stat: { view: 1_000_000, danmaku: 1200, favorite: 3000, reply: 400, like: 5000, coin: 900, share: 10 },
      dimension: { width: 1920, height: 1080, rotate: 0 },
      pages: [
        { cid: 11, page: 1, part: "第一集", duration: 200, first_frame: "" },
        { cid: 12, page: 2, part: "第二集", duration: 200, first_frame: "" },
      ],
    },
  })),
}));

vi.mock("@/store/play-list", () => ({
  usePlayList: Object.assign(
    (selector: (state: unknown) => unknown) =>
      selector({ list: [], playId: undefined, isPlaying: false, togglePlay: vi.fn() }),
    { getState: () => ({ play: vi.fn(), togglePlay: vi.fn() }) },
  ),
}));

vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: null }),
}));

vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));
vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenFavSelectModal: vi.fn() }) } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (path = "/track/BV1") => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/track" element={<TrackDetail />} />
          <Route path="/track/:bvid" element={<TrackDetail />} />
        </Routes>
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

describe("曲目详情舞台页", () => {
  test("封面头、数据、分P、简介与视频信息", async () => {
    const container = await render();
    await vi.waitFor(() => expect(container.textContent).toContain("夏夜的风"));

    expect(container.querySelector(".td-head")).toBeInTheDocument();
    expect(container.querySelectorAll(".stat")).toHaveLength(6);
    expect(container.querySelectorAll(".part-row")).toHaveLength(2);
    expect(container.querySelector(".td-desc")?.textContent).toContain("一首夏夜的歌");
    expect(container.querySelector(".kv")?.textContent).toContain("原创音乐");
    expect(container.textContent).toContain("BV1");
  });

  test("缺少 BV 号时显示空态而不是错误态", async () => {
    const container = await render("/track");
    expect(container.textContent).toContain("找不到这个曲目");
    expect(container.textContent).toContain("链接可能不完整");
    expect(container.textContent).toContain("去搜索");
    expect(container.textContent).not.toContain("曲目信息加载失败");
  });
});
