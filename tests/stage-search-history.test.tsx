import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { StageSearch } from "@/layout/stage/search";
import { useSearchHistory } from "@/store/search-history";

vi.mock("@/service/main-suggest", () => ({
  getSearchSuggestMain: vi.fn(async () => ({ code: 0, result: { tag: [] } })),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ root: ReturnType<typeof createRoot>; container: HTMLDivElement }> = [];

const renderSearch = async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/"]}>
        <StageSearch />
      </MemoryRouter>,
    ),
  );
  return container;
};

const seedHistory = (values: string[]) => {
  useSearchHistory.setState({
    items: values.map((value, index) => ({ value, time: 1000 + index })),
  });
};

const focusInput = async (container: HTMLElement) => {
  const input = container.querySelector<HTMLInputElement>("#stage-q");
  if (!input) throw new Error("未渲染搜索输入框");
  await act(async () => input.focus());
  return input;
};

const clickButton = async (container: HTMLElement, button: Element) => {
  // 真实指针点击先经 mousedown（这里用来验证 preventDefault 保焦），再派发 click。
  // 暂时关闭 act 环境，避免 React 把更新推迟到整次原生事件派发结束之后。
  const previous = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    button.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    if (container.contains(button)) {
      // 浏览器里 React 在根容器上的离散事件委托会同步提交 DOM 更新，删除按钮
      // 在 click 继续冒泡到 document 之前就已卸载；这正是触发 bug 的时序。
      // jsdom 不模拟这次同步提交，这里在 React 根监听器之后手动卸载按钮补齐。
      container.addEventListener("click", () => button.remove(), { once: true });
    }
    (button as HTMLElement).click();
  } finally {
    globalThis.IS_REACT_ACT_ENVIRONMENT = previous;
  }
  await act(async () => {});
};

beforeEach(() => {
  localStorage.clear();
  seedHistory(["成熟阿姨语音", "asmr", "合集"]);
});

afterEach(async () => {
  for (const item of mounted.splice(0)) {
    await act(async () => item.root.unmount());
    item.container.remove();
  }
});

describe("顶栏搜索历史", () => {
  test("删除单条历史后下拉保持打开，能继续删除剩余条目", async () => {
    const container = await renderSearch();
    const input = await focusInput(container);
    expect(container.querySelector(".search-pop")).not.toBeNull();

    const firstDelete = container.querySelector('[aria-label="删除历史 成熟阿姨语音"]');
    if (!firstDelete) throw new Error("未找到删除按钮");
    await clickButton(container, firstDelete);

    expect(container.querySelector(".search-pop")).not.toBeNull();
    expect(container.textContent).not.toContain("成熟阿姨语音");
    expect(container.textContent).toContain("asmr");
    expect(document.activeElement).toBe(input);

    const secondDelete = container.querySelector('[aria-label="删除历史 asmr"]');
    if (!secondDelete) throw new Error("未找到第二条删除按钮");
    await clickButton(container, secondDelete);
    expect(container.querySelector(".search-pop")).not.toBeNull();
    expect(container.textContent).not.toContain("asmr");
    expect(container.textContent).toContain("合集");
  });

  test("清除全部历史后下拉保持打开", async () => {
    const container = await renderSearch();
    await focusInput(container);
    const clearAll = Array.from(container.querySelectorAll("button")).find(button => button.textContent === "清除全部");
    if (!clearAll) throw new Error("未找到清除全部按钮");
    await clickButton(container, clearAll);

    expect(useSearchHistory.getState().items).toHaveLength(0);
    expect(container.querySelector(".search-pop")).not.toBeNull();
    expect(container.querySelector(".search-pop-empty")).not.toBeNull();
  });

  test("点击搜索区域外部仍会关闭下拉", async () => {
    const outside = document.createElement("button");
    outside.textContent = "外部";
    document.body.append(outside);
    try {
      const container = await renderSearch();
      await focusInput(container);
      expect(container.querySelector(".search-pop")).not.toBeNull();
      await clickButton(container, outside);
      expect(container.querySelector(".search-pop")).toBeNull();
    } finally {
      outside.remove();
    }
  });
});
