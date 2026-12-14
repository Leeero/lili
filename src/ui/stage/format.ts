/** 舞台内的时间与播放量格式；与原型 `L.fmt` / `L.num` 逐字一致。 */
export const formatTime = (seconds: number): string => {
  const safe = Math.max(0, Math.round(seconds || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
};

export const formatCount = (count: number): string => {
  if (count >= 100_000_000) return `${(count / 100_000_000).toFixed(1)} 亿`;
  if (count >= 10_000) return `${(count / 10_000).toFixed(1)} 万`;
  return String(count);
};
