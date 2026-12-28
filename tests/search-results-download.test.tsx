import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import SearchPage from "@/pages/search";

const { searchState, addMediaDownloadTask } = vi.hoisted(() => ({
  searchState: { keyword: "" },
  addMediaDownloadTask: vi.fn(async () => undefined),
}));

vi.mock("@heroui/react", async importOriginal => {
  const actual = await importOriginal<typeof import("@heroui/react")>();
  return { ...actual, addToast: vi.fn() };
});
vi.mock("@/store/search-history", () => ({
  useSearchHistory: Object.assign(
    (selector: (state: unknown) => unknown) => selector({ keyword: searchState.keyword }),
    { getState: () => ({ add: vi.fn() }) },
  ),
}));
vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: null }),
}));
vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));
vi.mock("@/service/web-interface-search-type", () => ({
  getWebInterfaceWbiSearchType: vi.fn(async (params: { search_type: string }) =>
    params.search_type === "video"
      ? {
          data: {
            result: [
              {
                aid: 1,
                bvid: "BV1test",
                title: "<em>测试</em>曲目",
                author: "测试UP",
                pic: "//i0.hdslb.com/test.jpg",
                mid: 9,
                duration: "03:20",
                play: 1000,
              },
            ],
            numResults: 1,
          },
        }
      : {
          data: {
            result: [{ mid: 9, uname: "测试UP", fans: 10, level: 3 }],
            numResults: 1,
          },
        },
  ),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
  searchState.keyword = "";
  delete (window as unknown as { electron?: unknown }).electron;
});

describe("搜索结果与下载入口", () => {
  test("有结果时能渲染搜索列表与工具栏，行内下载按钮提交正确的下载任务", async () => {
    searchState.keyword = "测试";
    (window as unknown as { electron: unknown }).electron = { addMediaDownloadTask };

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ root, container });
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={["/search"]}>
          <SearchPage />
        </MemoryRouter>,
      ),
    );

    await vi.waitFor(() => expect(container.textContent).toContain("测试曲目"));
    expect(container.textContent).toContain("测试UP");
    expect(container.textContent).toContain("仅音乐分区");
    expect(container.textContent).toContain("综合排序");

    const button = container.querySelector<HTMLButtonElement>('button[aria-label="下载音频"]');
    expect(button).not.toBeNull();
    await act(async () => {
      button?.click();
    });

    await vi.waitFor(() => expect(addMediaDownloadTask).toHaveBeenCalledTimes(1));
    expect(addMediaDownloadTask).toHaveBeenCalledWith(
      expect.objectContaining({
        outputFileType: "audio",
        title: "测试曲目",
        cover: "https://i0.hdslb.com/test.jpg",
        bvid: "BV1test",
      }),
    );
  });
});
