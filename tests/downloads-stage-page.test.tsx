import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, describe, expect, test, vi } from "vitest";

import DownloadList from "@/pages/download-list";

vi.mock("@/store/settings", () => ({
  useSettings: (selector: (state: unknown) => unknown) => selector({ downloadPath: "/Users/lero/Music/lili" }),
}));
vi.mock("@/store/modal", () => ({ useModalStore: { getState: () => ({ onOpenConfirmModal: vi.fn() }) } }));

const g = globalThis as unknown as { window: Window & { electron: Record<string, unknown> } };
g.window.electron = {
  getMediaDownloadTaskList: vi.fn(async () => []),
  syncMediaDownloadTaskList: vi.fn(() => () => undefined),
  openDirectory: vi.fn(),
  pauseMediaDownloadTask: vi.fn(),
  resumeMediaDownloadTask: vi.fn(),
  retryMediaDownloadTask: vi.fn(),
  cancelMediaDownloadTask: vi.fn(),
  clearMediaDownloadTaskList: vi.fn(),
};

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const render = async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/download-list"]}>
        <DownloadList />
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

describe("下载管理舞台页", () => {
  test("页头、类型页签与空态", async () => {
    const container = await render();
    await vi.waitFor(() => expect(container.textContent).toContain("还没有下载任务"));
    expect(container.querySelector(".page-title")?.textContent).toBe("下载管理");
    expect(container.querySelectorAll(".tab")).toHaveLength(3);
    expect(container.textContent).toContain("打开下载目录");
  });
});
