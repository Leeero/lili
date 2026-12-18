import { describe, expect, it } from "vitest";

import type { FavoriteItem } from "@/store/favorite";

import { buildLibrarySections, countLibraryItems, pickDefaultSelection } from "@/features/library/sections";

const fav = (id: number, title: string): FavoriteItem => ({ id, title, source: "favorite-folder" });
const season = (id: number, title: string): FavoriteItem => ({ id, title, source: "season" });
const series = (id: number, title: string): FavoriteItem => ({ id, title, source: "series" });

const base = {
  createdFavorites: [fav(1, "默认收藏夹")],
  collectedFavorites: [fav(2, "别人收藏夹"), season(21, "收藏的合集")],
  seasonSeries: [season(22, "自建合集"), series(31, "自建系列")],
  hiddenKeys: [] as string[],
};

describe("我的音乐左栏分区", () => {
  it("收藏夹平铺成两组，合集与系列各自成组且可折叠", () => {
    const sections = buildLibrarySections(base);

    expect(sections.map(section => [section.key, section.title, section.items.length, section.collapsible])).toEqual([
      ["created", "我创建的", 1, false],
      ["followed", "我追的", 1, false],
      ["season", "合集", 2, true],
      ["series", "系列", 1, true],
    ]);
  });

  it("合集/系列把自建与收藏的合并，且不串到收藏夹组里", () => {
    const sections = buildLibrarySections(base);
    const seasonSection = sections.find(section => section.key === "season");
    expect(seasonSection?.items.map(item => item.id)).toEqual([22, 21]);
    expect(sections.find(section => section.key === "followed")?.items.map(item => item.id)).toEqual([2]);
  });

  it("显隐配置里的键被过滤掉，计数同步减少", () => {
    const sections = buildLibrarySections({ ...base, hiddenKeys: ["favorite-folder:1", "series:31"] });
    expect(countLibraryItems(sections)).toBe(3);
    expect(sections.every(section => section.items.every(item => item.source !== "series"))).toBe(true);
  });

  it("默认选中：上次打开优先，其次第一个非空分组的第一项", () => {
    const sections = buildLibrarySections(base);
    expect(pickDefaultSelection(sections, "season:21")?.item.title).toBe("收藏的合集");
    expect(pickDefaultSelection(sections, "favorite-folder:999")?.item.title).toBe("默认收藏夹");
    expect(pickDefaultSelection(buildLibrarySections({ ...base, createdFavorites: [] }), undefined)?.item.id).toBe(2);
    expect(
      pickDefaultSelection(
        buildLibrarySections({ createdFavorites: [], collectedFavorites: [], seasonSeries: [] }),
        undefined,
      ),
    ).toBeUndefined();
  });
});
