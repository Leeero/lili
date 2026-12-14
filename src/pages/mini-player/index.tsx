import { useEffect, useMemo, useRef } from "react";

import { useShallow } from "zustand/react/shallow";

import { AppShell } from "@/app/shell";
import { createBroadcastChannel, toggleMiniMode } from "@/common/utils/mini-player";
import { formatDuration } from "@/common/utils/time";
import { SystemIntegrationView } from "@/features/player/system-integration-view";
import PlayBar from "@/layout/playbar";
import TopBar from "@/layout/topbar";
import { usePlayProgress } from "@/store/play-progress";
import { StageCover } from "@/ui/stage/cover";
import { StageIcon, type StageIconName } from "@/ui/stage/icons";
import { StageIconButton } from "@/ui/stage/primitives";

import { createMiniPlayerActions } from "./actions";
import { usePlayState } from "./play-state";
import { useStyle } from "./use-style";

import "./mini-player-stage.css";

const MODE_ICON: Record<number, StageIconName> = { 1: "order", 2: "loop", 3: "shuffle", 4: "one" };

const CompactMiniPlayer = () => {
  const { isSingle, isPlaying, title, artist, cover, duration, playMode } = usePlayState(
    useShallow(state => ({
      isSingle: state.isSingle,
      isPlaying: state.isPlaying,
      title: state.title,
      artist: state.artist,
      cover: state.cover,
      duration: state.duration,
      playMode: state.playMode,
    })),
  );
  const currentTime = usePlayProgress(s => s.currentTime);
  const setCurrentTime = usePlayProgress(s => s.setCurrentTime);
  const updatePlayState = usePlayState(state => state.update);
  const bcRef = useRef<BroadcastChannel>(null);

  const actions = useMemo(
    () =>
      createMiniPlayerActions(message => {
        bcRef.current?.postMessage(message);
      }),
    [],
  );

  useStyle();

  useEffect(() => {
    bcRef.current = createBroadcastChannel();
    actions.initialize();

    bcRef.current.onmessage = ev => {
      const { from, state } = ev.data || {};
      if (from !== "main" || !state) return;

      updatePlayState(state);
      if (typeof state.currentTime === "number") {
        setCurrentTime(state.currentTime);
      }
    };

    return () => {
      if (!bcRef.current) return;
      bcRef.current.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mini-stage window-drag">
      <StageCover src={cover} alt={title || "当前播放"} hue={(title?.length ?? 0) * 37} className="mini-cover" />
      <div className="mini-main">
        <div className="mini-copy">
          <div className="mini-title">{title || "未在播放"}</div>
          <div className="mini-by">{title ? artist || "未知" : "从主窗口选择曲目"}</div>
        </div>
        <div className="mini-prog window-no-drag">
          <span className="num">{title ? formatDuration(currentTime) : "-:--"}</span>
          <div
            className="bar"
            role="slider"
            aria-label="播放进度"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={0}
            onClick={event => {
              if (!title || duration <= 0) return;
              const rect = event.currentTarget.getBoundingClientRect();
              actions.seek(Math.max(0, Math.min(duration, ((event.clientX - rect.left) / rect.width) * duration)));
            }}
          >
            <i style={{ width: `${duration > 0 ? Math.min(1, currentTime / duration) * 100 : 0}%` }} />
            <b style={{ left: `${duration > 0 ? Math.min(1, currentTime / duration) * 100 : 0}%` }} />
          </div>
          <span className="num">{title ? formatDuration(duration) : "-:--"}</span>
        </div>
        <div className="mini-ctl window-no-drag">
          <StageIconButton
            icon={MODE_ICON[playMode ?? 2] ?? "loop"}
            label="播放模式"
            size={16}
            onClick={actions.togglePlayMode}
          />
          <button
            type="button"
            className="tp-mini"
            aria-label="上一首"
            disabled={!title || isSingle}
            onClick={actions.previous}
          >
            <StageIcon name="prev" size={16} />
          </button>
          <button
            type="button"
            className="tp-mini tp-main"
            aria-label={isPlaying ? "暂停" : "播放"}
            disabled={!title}
            onClick={actions.togglePlay}
          >
            <StageIcon name={isPlaying ? "pause" : "play"} size={18} />
          </button>
          <button
            type="button"
            className="tp-mini"
            aria-label="下一首"
            disabled={!title || isSingle}
            onClick={actions.next}
          >
            <StageIcon name="next" size={16} />
          </button>
          <StageIconButton icon="expand" label="返回完整播放器" size={16} onClick={() => void toggleMiniMode()} />
        </div>
      </div>
    </div>
  );
};

/**
 * `/mini-player` 同时承载两种窗口形态：主窗口中的系统集成页，以及 Electron 创建的
 * 360×132 独立播放窗。用实际视口宽度分流，避免为视觉页牺牲真正的迷你窗口能力。
 */
const MiniPlayer = () => {
  if (window.innerWidth <= 600) return <CompactMiniPlayer />;

  return (
    <AppShell topbar={<TopBar />} player={<PlayBar />}>
      <SystemIntegrationView />
    </AppShell>
  );
};

export default MiniPlayer;
