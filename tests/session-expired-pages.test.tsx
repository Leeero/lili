import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import History from "@/pages/history";
import Library from "@/pages/library";

vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: { isLogin: true, mid: 1 } }),
}));

vi.mock("@/store/favorite", async () => {
  const { SessionExpiredError } = await import("@/common/utils/session");
  const reject = async () => {
    throw new SessionExpiredError();
  };
  const state = {
    createdFavorites: [],
    collectedFavorites: [],
    seasonSeries: [],
    updateCreatedFavorites: reject,
    updateCollectedFavorites: reject,
    updateSeasonSeries: reject,
  };
  return { useFavoritesStore: (selector: (value: unknown) => unknown) => selector(state) };
});

vi.mock("@/store/settings", () => ({
  useSettings: (selector: (state: unknown) => unknown) => selector({ hiddenLibraryKeys: [] }),
}));
vi.mock("@/store/play-list", () => ({
  usePlayList: (selector: (state: unknown) => unknown) => selector({ list: [], playId: undefined, isPlaying: false }),
}));
vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));
vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenConfirmModal: vi.fn() }) } }));
vi.mock("@/features/playlist/load-tracks", () => ({ loadAllPlaylistTracks: vi.fn(async () => []) }));
vi.mock("@/features/playlist/bulk-actions", () => ({ executePlaylistBulkAction: vi.fn(async () => undefined) }));
vi.mock("@/service/web-interface-history-search", () => ({
  searchWebInterfaceHistory: vi.fn(async () => ({ code: -101, message: "账号未登录", ttl: 1, data: null })),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (element: React.ReactNode) => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(<MemoryRouter initialEntries={["/"]}>{element}</MemoryRouter>));
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("登录态失效页", () => {
  test("我的音乐显示登录已失效，而不是空库", async () => {
    const container = await render(<Library />);
    await vi.waitFor(() => expect(container.textContent).toContain("登录已失效"));
    expect(container.textContent).toContain("收藏夹暂时无法读取");
    expect(container.textContent).toContain("重新登录");
    expect(container.textContent).toContain("重新加载");
    expect(container.querySelector(".tile")).toBeNull();
  });

  test("B 站历史显示登录已失效", async () => {
    const container = await render(<History />);
    await vi.waitFor(() => expect(container.textContent).toContain("登录已失效"));
    expect(container.textContent).toContain("B 站历史需要有效的登录状态");
  });
});
