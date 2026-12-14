import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import Library from "@/pages/library";

const { createdFavorites } = vi.hoisted(() => ({
  createdFavorites: [
    { id: 1, title: "我创建的收藏夹", cover: "a.jpg", type: 11, mid: 1, trackCount: 12, source: "favorite-folder" },
    { id: 2, title: "我创建的合集", cover: "b.jpg", type: 21, mid: 1, trackCount: 8, source: "season" },
  ],
}));

vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: { isLogin: true, mid: 1 } }),
}));

vi.mock("@/store/favorite", () => {
  const state = {
    createdFavorites,
    collectedFavorites: [],
    seasonSeries: [],
    updateCreatedFavorites: vi.fn(async () => undefined),
    updateCollectedFavorites: vi.fn(async () => undefined),
    updateSeasonSeries: vi.fn(async () => undefined),
  };
  return { useFavoritesStore: (selector: (value: unknown) => unknown) => selector(state) };
});

vi.mock("@/store/settings", () => ({
  useSettings: (selector: (state: unknown) => unknown) => selector({ hiddenLibraryKeys: [] }),
}));

vi.mock("@/features/playlist/load-tracks", () => ({ loadAllPlaylistTracks: vi.fn(async () => []) }));
vi.mock("@/features/playlist/bulk-actions", () => ({ executePlaylistBulkAction: vi.fn(async () => undefined) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/library"]}>
        <Library />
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

describe("我的音乐舞台页", () => {
  test("页头、分类页签与播放列表瓦片", async () => {
    const container = await render();

    expect(container.querySelector(".page-title")?.textContent).toBe("我的音乐");
    expect(container.querySelectorAll(".tab")).toHaveLength(2);
    expect(container.querySelectorAll(".tile")).toHaveLength(2);
    expect(container.textContent).toContain("我创建的收藏夹");
    expect(container.textContent).toContain("收藏夹");
    expect(container.textContent).toContain("合集");
  });
});
