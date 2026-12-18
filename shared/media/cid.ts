/**
 * 稿件 cid 规范化（渲染侧与主进程共用）。
 *
 * B 站列表接口会把「没有分P信息」的条目写成 `cid: "0"` 或空串，直接拿去请求
 * `/x/player/wbi/playurl` 会被判成参数错误（code -400）。这里只接受正整数，
 * 其余一律当成缺失，让调用方回落到「按 bvid 重新取稿件详情」。
 */
export const normalizeCid = (value?: string | number | null): string | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0 || !Number.isInteger(numeric)) return undefined;
  return String(numeric);
};
