import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import History from "@/pages/history";

vi.mock("@/store/user", () => ({
  useUser: (selector: (state: unknown) => unknown) => selector({ user: null }),
}));
vi.mock("@/store/play-list", () => ({
  usePlayList: (selector: (state: unknown) => unknown) => selector({ list: [], playId: undefined, isPlaying: false }),
}));
vi.mock("@/store/login-modal", () => ({ openLoginModal: vi.fn() }));
vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenConfirmModal: vi.fn() }) } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("B 站历史舞台页", () => {
  test("未登录时给登录门禁，不伪装成空历史", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ root, container });
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={["/history"]}>
          <History />
        </MemoryRouter>,
      ),
    );
    expect(container.querySelector('[role="status"]')).toHaveTextContent("登录后查看 B 站历史");
    expect(container.textContent).toContain("不是 lili 的播放记录");
  });
});
