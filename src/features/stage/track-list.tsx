import { useMemo, type MouseEvent, type ReactNode } from "react";
import { useNavigate } from "react-router";

import type { Track } from "@/domain/track";
import type { StageTrack } from "@/ui/stage/types";

import { executeTrackAction } from "@/features/track/actions";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { usePlayList } from "@/store/play-list";
import { StageRows, StageTiles, type StageRowColumn } from "@/ui/stage/display";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";

import { isCurrentTrack, toStageTrack } from "./track-adapter";

export type StageTrackViewMode = "list" | "grid" | "compact";

interface StageTrackListProps {
  tracks: readonly Track[];
  view?: StageTrackViewMode;
  /** 图表头部；不传则不显示。 */
  head?: readonly ReactNode[];
  columns?: readonly StageRowColumn[];
  /** 榜单名次：前 3 名用灯黄衬线数字。 */
  rank?: boolean;
  showCover?: boolean;
  emptyText?: string;
  tileSub?: (track: Track) => ReactNode;
  /** 页面特有的上下文菜单项（收藏夹「取消收藏」等），追加在默认项之后。 */
  extraMenuItems?: (track: Track) => StageMenuEntry[];
}

/**
 * 舞台化的曲目列表：行 / 瓦片 / 紧凑三种视图，操作直接落到现有 `executeTrackAction`。
 *
 * 页面只提供领域 Track；当前播放标记、菜单锚点与右键入口都在这里统一处理。
 */
export const StageTrackList = ({
  tracks,
  view = "list",
  head,
  columns,
  rank = false,
  showCover = true,
  emptyText,
  tileSub,
  extraMenuItems,
}: StageTrackListProps) => {
  const navigate = useNavigate();
  const list = usePlayList(state => state.list);
  const playId = usePlayList(state => state.playId);
  const isPlaying = usePlayList(state => state.isPlaying);
  const playItem = useMemo(() => (list ?? []).find(item => item.id === playId), [list, playId]);
  const stageTracks = useMemo(() => tracks.map(toStageTrack), [tracks]);
  const current = useMemo(() => tracks.find(track => isCurrentTrack(track, playItem)), [playItem, tracks]);
  const { menu, open, close } = useStageMenu();

  const menuTrack = menu ? tracks.find(track => track.id === menu.kind) : undefined;

  const run = (
    track: Track,
    action: "play" | "play-next" | "add-to-playlist" | "favorite" | "download-audio" | "download-video" | "open-source",
  ) => {
    if (action === "play" && isCurrentTrack(track, playItem)) {
      usePlayList.getState().togglePlay();
      return;
    }
    void executeTrackAction(action, track);
  };

  const handleAction = (action: string, stageTrack: StageTrack, event?: MouseEvent<HTMLButtonElement>) => {
    const track = tracks.find(item => item.id === stageTrack.id);
    if (!track) return;
    if (action === "menu") {
      if (event) open(track.id, event);
      return;
    }
    if (action === "next") return run(track, "play-next");
    if (action === "enqueue") return run(track, "add-to-playlist");
    if (action === "favorite") return run(track, "favorite");
    if (action === "download") return run(track, "download-audio");
  };

  const menuItems: StageMenuEntry[] = menuTrack
    ? [
        {
          key: "play",
          label: "播放",
          icon: "play",
          disabled: menuTrack.invalid,
          onSelect: () => (close(), run(menuTrack, "play")),
        },
        {
          key: "next",
          label: "下一首播放",
          icon: "next",
          disabled: menuTrack.invalid,
          onSelect: () => (close(), run(menuTrack, "play-next")),
        },
        {
          key: "queue",
          label: "添加到播放列表",
          icon: "queue",
          disabled: menuTrack.invalid,
          onSelect: () => (close(), run(menuTrack, "add-to-playlist")),
        },
        { type: "separator" },
        {
          key: "fav",
          label: "收藏到收藏夹…",
          icon: "heart",
          disabled: menuTrack.invalid,
          onSelect: () => (close(), run(menuTrack, "favorite")),
        },
        {
          key: "audio",
          label: "下载音频",
          icon: "download",
          disabled: menuTrack.invalid,
          onSelect: () => (close(), run(menuTrack, "download-audio")),
        },
        ...(menuTrack.sourceRef.bvid
          ? [
              {
                key: "video",
                label: "下载视频",
                icon: "video",
                disabled: menuTrack.invalid,
                onSelect: () => (close(), run(menuTrack, "download-video")),
              } as const,
            ]
          : []),
        { type: "separator" },
        ...(menuTrack.sourceRef.bvid
          ? [
              {
                key: "detail",
                label: "查看详情",
                icon: "info",
                onSelect: () => {
                  close();
                  navigate(`/track/${menuTrack.sourceRef.bvid}`);
                },
              } as const,
            ]
          : []),
        {
          key: "open",
          label: "在 B 站打开",
          icon: "external",
          onSelect: () => (close(), void executeTrackAction("open-source", menuTrack)),
        },
        ...(extraMenuItems?.(menuTrack).length ? [{ type: "separator" } as const, ...extraMenuItems(menuTrack)] : []),
      ]
    : [];

  if (!tracks.length) {
    return emptyText ? <div className="lyric-note">{emptyText}</div> : null;
  }

  const menuNode = menu && menuTrack && (
    <StageMenu
      items={menuItems}
      label={menuTrack.title}
      style={{
        position: "fixed",
        left: Math.max(8, Math.min(menu.x, window.innerWidth - 212)),
        top: Math.max(8, menu.y - 40),
      }}
    />
  );

  if (view === "grid") {
    return (
      <>
        <StageTiles
          tracks={stageTracks}
          currentId={current?.id}
          playing={isPlaying}
          onPlay={stageTrack => {
            const track = tracks.find(item => item.id === stageTrack.id);
            if (track) run(track, "play");
          }}
          sub={stageTrack => {
            const track = tracks.find(item => item.id === stageTrack.id);
            return track ? (tileSub?.(track) ?? track.creator?.name ?? "未知创作者") : "未知创作者";
          }}
        />
        {menuNode}
      </>
    );
  }

  return (
    <>
      <StageRows
        tracks={stageTracks}
        compact={view === "compact"}
        head={head}
        showCover={showCover}
        currentId={current?.id}
        playing={isPlaying}
        rowProps={{
          rank,
          columns,
          onAction: handleAction,
          onDoubleClick: stageTrack => {
            const track = tracks.find(item => item.id === stageTrack.id);
            if (track) run(track, "play");
          },
        }}
      />
      {menuNode}
    </>
  );
};
