import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import SearchPage from "@/pages/search";

vi.mock("@/store/search-history", () => ({
  useSearchHistory: Object.assign((selector: (state: unknown) => unknown) => selector({ keyword: "" }), {
    getState: () => ({ add: vi.fn() }),
  }),
}));
vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: null }),
}));
vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("搜索舞台页", () => {
  test("没有关键词时给出搜索引导，不发请求", async () => {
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
    expect(container.querySelector('[role="status"]')).toHaveTextContent("搜索音乐视频或创作者");
    expect(container.textContent).toContain("试试「夏夜的风」");
  });
});
