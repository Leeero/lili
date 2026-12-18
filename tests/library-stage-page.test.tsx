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
    modifyCreatedFavorite: vi.fn(),
  };
  const useFavoritesStore = (selector: (value: unknown) => unknown) => selector(state);
  useFavoritesStore.getState = () => state;
  return { useFavoritesStore };
});

vi.mock("@/store/settings", () => ({
  useSettings: (selector: (state: unknown) => unknown) => selector({ hiddenLibraryKeys: [] }),
}));

vi.mock("@/service/fav-folder-info", () => ({
  getFavFolderInfo: vi.fn(async () => ({
    code: 0,
    data: { id: 1, title: "我创建的收藏夹", cover: "a.jpg", media_count: 12, type: 11 },
  })),
}));

vi.mock("@/service/fav-resource", () => ({
  getFavResourceList: vi.fn(async () => ({ code: 0, data: { info: { id: 1 }, medias: [], has_more: false } })),
}));

vi.mock("@/features/playlist/bulk-actions", () => ({ executePlaylistBulkAction: vi.fn(async () => undefined) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (entry = "/library") => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <Library />
      </MemoryRouter>,
    ),
  );
  await act(async () => undefined);
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("我的音乐舞台页", () => {
  test("左栏列出播放列表，右栏直接显示所选列表内容", async () => {
    const container = await render();

    expect(container.querySelector(".page-title")?.textContent).toBe("我的音乐");
    expect(container.querySelector(".lib-rail")).not.toBeNull();
    expect(container.querySelector(".lib-pane")).not.toBeNull();

    // 收藏夹平铺；合集默认折叠（只留分组头）
    expect(container.querySelectorAll('[data-section="created"] .lib-item')).toHaveLength(1);
    expect(container.querySelector('[data-section="season"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-section="season"] .lib-item')).toHaveLength(0);

    expect(container.textContent).toContain("我创建的收藏夹");
    expect(container.textContent).toContain("合集");
    // 空分组不渲染（这里没有「我追的」条目）
    expect(container.textContent).not.toContain("我追的");
  });

  test("深链 ?folder= 选中指定播放列表", async () => {
    const container = await render("/library?folder=favorite-folder:1");

    expect(container.querySelector(".lib-item.is-active")?.getAttribute("data-key")).toBe("favorite-folder:1");
  });
});
