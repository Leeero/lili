import type { FavoriteItem } from "@/store/favorite";

import { favoriteTileKey } from "./grouping";

/**
 * 「我的音乐」左栏的分区模型（master-detail 的 master 侧）。
 *
 * 一级页不再是播放列表卡片墙，而是「收藏夹列表 + 右侧内容」：
 * - 我创建的 / 我追的 两组收藏夹平铺；
 * - 合集 / 系列折叠在下面的分组里（数量多、访问频率低）；
 * - 本地目录不在这里（左轨单独进入）。
 *
 * 条目键沿用显隐配置的 `favoriteTileKey`（`${source}:${id}`），因此
 * 「设置 → 常规 → 我的音乐显示」里隐藏的条目在这里同样不出现。
 */

export type LibrarySectionKey = "created" | "followed" | "season" | "series";

export interface LibrarySection {
  key: LibrarySectionKey;
  title: string;
  items: FavoriteItem[];
  /** 折叠组默认收起；收藏夹两组常开。 */
  collapsible: boolean;
}

/** 条目按 `source` 归组：收藏夹(我创建的/我追的) / 合集 / 系列。 */
const isFavorite = (item: FavoriteItem) => item.source === "favorite-folder";

export const buildLibrarySections = ({
  createdFavorites,
  collectedFavorites,
  seasonSeries,
  hiddenKeys,
}: {
  createdFavorites: FavoriteItem[];
  collectedFavorites: FavoriteItem[];
  seasonSeries: FavoriteItem[];
  hiddenKeys: readonly string[];
}): LibrarySection[] => {
  const hidden = new Set(hiddenKeys);
  const seen = new Set<string>();
  const visible = (items: FavoriteItem[]) =>
    items.filter(item => {
      const key = favoriteTileKey(item);
      if (hidden.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  // 合集/系列：自建的通常在 seasonSeries，收藏的混在 collectedFavorites 里（type 21/31）；
  // 三份列表都扫一遍再去重，避免某个来源把条目放在别处时从左栏消失。
  const seasonItems = [...seasonSeries, ...createdFavorites, ...collectedFavorites];
  const seasons = visible(seasonItems.filter(item => item.source === "season"));
  const series = visible(seasonItems.filter(item => item.source === "series"));

  return [
    { key: "created", title: "我创建的", items: visible(createdFavorites.filter(isFavorite)), collapsible: false },
    { key: "followed", title: "我追的", items: visible(collectedFavorites.filter(isFavorite)), collapsible: false },
    { key: "season", title: "合集", items: seasons, collapsible: true },
    { key: "series", title: "系列", items: series, collapsible: true },
  ];
};

/**
 * 默认选中项：优先记住的上次选择（仍可见时），否则第一个非空分组的第一项。
 * 一轮下来什么都没选到就返回 undefined，右栏显示空态。
 */
export const pickDefaultSelection = (
  sections: readonly LibrarySection[],
  lastKey?: string,
): { section: LibrarySectionKey; item: FavoriteItem } | undefined => {
  if (lastKey) {
    for (const section of sections) {
      const hit = section.items.find(item => favoriteTileKey(item) === lastKey);
      if (hit) return { section: section.key, item: hit };
    }
  }
  for (const section of sections) {
    if (section.items.length) return { section: section.key, item: section.items[0] };
  }
  return undefined;
};

export const countLibraryItems = (sections: readonly LibrarySection[]) =>
  sections.reduce((total, section) => total + section.items.length, 0);
