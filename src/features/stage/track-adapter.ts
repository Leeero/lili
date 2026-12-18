import type { Track } from "@/domain/track";
import type { PlayData } from "@/store/play-list";
import type { StageTrack } from "@/ui/stage/types";

import { hueFromString } from "./hue";

/** 领域 Track → 舞台行 / 瓦片形状。只做展示映射，不改播放语义。 */
export const toStageTrack = (track: Track): StageTrack => ({
  id: track.id,
  title: track.title,
  creator: track.creator?.name ?? "未知创作者",
  creatorId: track.creator?.id,
  hue: hueFromString(track.id || track.title),
  seed: hueFromString(track.id || track.title) % 4,
  duration: track.duration ?? 0,
  playCount: track.playCount,
  src: track.source === "local" ? "local" : "online",
  invalid: track.invalid,
  cover: track.cover,
});

/** 当前播放项是否就是这一条领域 Track。分P 视频按 bvid 归并。 */
export const isCurrentTrack = (track: Track, playItem?: PlayData): boolean => {
  if (!playItem) return false;
  if (track.source === "local") {
    return playItem.source === "local" && (track.sourceRef.localPath === playItem.audioUrl || track.id === playItem.id);
  }
  if (track.sourceRef.bvid) return track.sourceRef.bvid === playItem.bvid;
  return track.sourceRef.sid !== undefined && track.sourceRef.sid === playItem.sid;
};
