import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import NotFound from "@/pages/not-found";
import SocialPage from "@/pages/social";

vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: null }),
}));
vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async (node: React.ReactNode, path = "/") => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>));
  return container;
};

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("S5 页面壳层", () => {
  test("404 使用舞台状态块并给出两个出口", async () => {
    const container = await render(<NotFound />, "/missing");
    expect(container.querySelector(".state-title")?.textContent).toBe("这个页面不存在");
    expect(container.textContent).toContain("回到发现音乐");
    expect(container.textContent).toContain("搜索音乐");
  });

  test("关注与动态未登录时给登录门禁", async () => {
    const container = await render(<SocialPage />, "/follow");
    expect(container.querySelector(".state-title")?.textContent).toBe("登录后查看关注与动态");
    expect(container.textContent).toContain("登录");
  });
});
