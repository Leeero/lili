import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import LocalMusicPage from "@/pages/local-music";

const { emptyDirs } = vi.hoisted(() => ({ emptyDirs: [] as string[] }));

vi.mock("@/store/settings", () => ({
  useSettings: Object.assign(
    (selector: (state: unknown) => unknown) => selector({ localMusicDirs: emptyDirs, update: vi.fn() }),
    { getState: () => ({ localMusicDirs: emptyDirs }) },
  ),
}));
vi.mock("@/store/play-list", () => ({
  usePlayList: (selector: (state: unknown) => unknown) => selector({ playId: undefined, isPlaying: false }),
}));
vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenConfirmModal: vi.fn() }) } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("本地音乐舞台页", () => {
  test("没有目录时引导添加目录", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    mounted.push({ root, container });
    await act(async () =>
      root.render(
        <MemoryRouter initialEntries={["/local-music"]}>
          <LocalMusicPage />
        </MemoryRouter>,
      ),
    );
    expect(container.querySelector('[role="status"]')).toHaveTextContent("还没有添加音乐目录");
    expect(container.textContent).toContain("添加目录");
  });
});
