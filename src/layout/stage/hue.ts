import type { PlayData } from "@/store/play-list";

/** 没有真实封面时，用标题 / BV 号生成稳定的封套色相。 */
export const hueOf = (item?: PlayData) => {
  const seed = item?.bvid || item?.title || "";
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) % 360;
  return hash;
};
