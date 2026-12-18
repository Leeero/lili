import { useMemo } from "react";

import { AUDIO_QUALITY_LABEL } from "@/common/constants/audio";
import { usePlayList, type PlayData } from "@/store/play-list";
import { usePlayProgress } from "@/store/play-progress";

export interface StageTrackView {
  item?: PlayData;
  title: string;
  creator: string;
  cover?: string;
  duration: number;
  currentTime: number;
  progress: number;
  ready: boolean;
  isLocal: boolean;
  isVideo: boolean;
  canVideo: boolean;
  quality: string;
  parts: PlayData[];
  partIndex: number;
  partCount: number;
}

/**
 * 舞台只读视图。
 *
 * 队列里多分 P 视频的每一集是独立 `PlayData`；按 `bvid` 聚拢得到分P 列表，
 * 当前集由 `pageIndex` 决定。舞台不复制播放器状态，所有操作直接落到 `play-list`。
 */
export const useStageTrack = (): StageTrackView => {
  const list = usePlayList(state => state.list);
  const playId = usePlayList(state => state.playId);
  const storeDuration = usePlayList(state => state.duration);
  const currentTime = usePlayProgress(state => state.currentTime);

  const item = useMemo(() => list.find(row => row.id === playId), [list, playId]);
  const parts = useMemo(() => {
    if (!item?.hasMultiPart || !item.bvid) return [];
    return list
      .filter(row => row.type === "mv" && row.bvid === item.bvid)
      .toSorted((a, b) => (a.pageIndex ?? 0) - (b.pageIndex ?? 0));
  }, [list, item]);

  const duration = storeDuration || item?.duration || 0;
  const isLocal = item?.source === "local";

  return {
    item,
    title: item?.pageTitle || item?.title || "",
    creator: isLocal ? "本地音乐" : item?.ownerName || "",
    cover: item?.pageCover || item?.cover,
    duration,
    currentTime,
    progress: duration > 0 ? Math.min(1, currentTime / duration) : 0,
    ready: Boolean(item),
    isLocal,
    isVideo: item?.type === "mv",
    canVideo: !isLocal && item?.type === "mv" && Boolean(item.videoUrl),
    quality: item?.isLossless ? AUDIO_QUALITY_LABEL.lossless : item?.isDolby ? AUDIO_QUALITY_LABEL.dolby : "标准音质",
    parts,
    partIndex: item?.pageIndex ?? 0,
    partCount: item?.totalPage ?? 0,
  };
};
