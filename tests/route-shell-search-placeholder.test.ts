import { describe, expect, test } from "vitest";

import { DEFAULT_SEARCH_PLACEHOLDER, resolveSearchPlaceholder } from "@/layout/route-shell";

describe("顶栏搜索占位（原型逐页文案）", () => {
  test("播放列表使用收藏夹文案", () => {
    expect(resolveSearchPlaceholder("/collection/1")).toBe("搜索收藏夹与合集");
  });

  test("本地音乐使用按标题过滤文案", () => {
    expect(resolveSearchPlaceholder("/local-music")).toBe("搜索本地音乐（按标题过滤）");
  });

  test("其余路由回落到缺省文案", () => {
    expect(resolveSearchPlaceholder("/")).toBe(DEFAULT_SEARCH_PLACEHOLDER);
    expect(resolveSearchPlaceholder("/settings")).toBe(DEFAULT_SEARCH_PLACEHOLDER);
  });
});
