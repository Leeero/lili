import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { useNavigate } from "react-router";

import { addToast } from "@heroui/react";
import classNames from "classnames";

import { PlayMode } from "@/common/constants/audio";
import { toggleMiniMode } from "@/common/utils/mini-player";
import { openFavoriteForCurrentTrack } from "@/common/utils/player-command";
import { useStageTrack } from "@/features/player/stage-track";
import { useMusicFavStore } from "@/store/music-fav";
import { usePlayList, type PlayData } from "@/store/play-list";
import { usePlayProgress } from "@/store/play-progress";
import { useStageUi } from "@/store/stage-ui";
import { StageCover } from "@/ui/stage/cover";
import { formatTime } from "@/ui/stage/format";
import { StageIcon, type StageIconName } from "@/ui/stage/icons";
import { StageMenu, StageModal, StagePopover, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageIconButton, StageTag, StageTabs } from "@/ui/stage/primitives";
import { applyTint, DEFAULT_TINT, extractTintFromImage } from "@/ui/stage/tint";

import { hueOf } from "./hue";
import { LyricsPanel, PartsPanel, QueuePanel } from "./panels";
import { useStageMenu } from "./use-stage-menu";

const MODE_META: Record<PlayMode, { icon: StageIconName; label: string }> = {
  [PlayMode.Sequence]: { icon: "order", label: "顺序播放" },
  [PlayMode.Loop]: { icon: "loop", label: "列表循环" },
  [PlayMode.Random]: { icon: "shuffle", label: "随机播放" },
  [PlayMode.Single]: { icon: "one", label: "单曲循环" },
};

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

const toPlayItem = (item: PlayData) => ({
  type: item.type,
  id: item.id,
  source: item.source,
  audioUrl: item.audioUrl,
  title: item.title,
  bvid: item.bvid,
  cid: item.cid,
  sid: item.sid,
  cover: item.pageCover || item.cover,
  ownerName: item.ownerName,
  ownerMid: item.ownerMid,
});

/* ── 视频画面 ─────────────────────────────────────────── */
const StageVideo = ({ item, isPlaying, rate }: { item?: PlayData; isPlaying: boolean; rate: number }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const currentTime = usePlayProgress(state => state.currentTime);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = rate || 1;
    if (isPlaying) {
      const audioTime = usePlayProgress.getState().currentTime || 0;
      if (Math.abs(video.currentTime - audioTime) > 0.75) video.currentTime = audioTime;
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [isPlaying, rate, item?.videoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (Math.abs(video.currentTime - currentTime) > 0.75) video.currentTime = currentTime;
  }, [currentTime]);

  return (
    <div className="stage-video">
      {item?.videoUrl && <video ref={videoRef} src={item.videoUrl} aria-label="当前播放视频画面" muted playsInline />}
      {/* 有真实画面时不再叠占位说明：它会和画面自带字幕撞在底部中央。 */}
      {!item?.videoUrl && <div className="stage-video-note">视频画面 · {item?.pageTitle || item?.title}</div>}
    </div>
  );
};

/* ── 进度条 ───────────────────────────────────────────── */
const StageProgress = ({
  currentTime,
  duration,
  onSeek,
}: {
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
}) => {
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const seekFromEvent = (event: MouseEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(duration, ((event.clientX - rect.left) / rect.width) * duration)));
  };

  return (
    <div className="stage-prog">
      <span className="num">{formatTime(currentTime)}</span>
      <div
        className="bar"
        role="slider"
        aria-label="播放进度"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        tabIndex={0}
        onClick={seekFromEvent}
        onKeyDown={event => {
          if (event.key === "ArrowLeft") onSeek(Math.max(0, currentTime - 5));
          if (event.key === "ArrowRight") onSeek(Math.min(duration, currentTime + 5));
        }}
      >
        <i style={{ width: `${progress * 100}%` }} />
        <b style={{ left: `${progress * 100}%` }} />
      </div>
      <span className="num">{formatTime(duration)}</span>
    </div>
  );
};

/* ── 舞台 ─────────────────────────────────────────────── */
export const StageView = () => {
  const navigate = useNavigate();
  const view = useStageTrack();
  const { item } = view;
  const list = usePlayList(state => state.list);
  const playId = usePlayList(state => state.playId);
  const isPlaying = usePlayList(state => state.isPlaying);
  const playMode = usePlayList(state => state.playMode);
  const volume = usePlayList(state => state.volume);
  const isMuted = usePlayList(state => state.isMuted);
  const rate = usePlayList(state => state.rate);
  const shouldKeepPagesOrder = usePlayList(state => state.shouldKeepPagesOrderInRandomPlayMode);
  const togglePlay = usePlayList(state => state.togglePlay);
  const previous = usePlayList(state => state.prev);
  const next = usePlayList(state => state.next);
  const seek = usePlayList(state => state.seek);
  const setVolume = usePlayList(state => state.setVolume);
  const toggleMute = usePlayList(state => state.toggleMute);
  const setPlayMode = usePlayList(state => state.setPlayMode);
  const setRate = usePlayList(state => state.setRate);
  const playListItem = usePlayList(state => state.playListItem);
  const addToNext = usePlayList(state => state.addToNext);
  const removeQueueItem = usePlayList(state => state.delPage);
  const clearQueue = usePlayList(state => state.clear);
  const setKeepPagesOrder = usePlayList(state => state.setShouldKeepPagesOrderInRandomPlayMode);

  const lights = useStageUi(state => state.lights);
  const panel = useStageUi(state => state.panel);
  const video = useStageUi(state => state.video);
  const videoPanel = useStageUi(state => state.videoPanel);
  const partQuery = useStageUi(state => state.partQuery);
  const setLights = useStageUi(state => state.setLights);
  const setPanel = useStageUi(state => state.setPanel);
  const toggleVideo = useStageUi(state => state.toggleVideo);
  const setVideoPanel = useStageUi(state => state.setVideoPanel);
  const setPartQuery = useStageUi(state => state.setPartQuery);
  const resetForTrack = useStageUi(state => state.resetForTrack);

  const { menu, open, close } = useStageMenu();
  const [confirmClear, setConfirmClear] = useState(false);
  const isDark = lights === "dark";
  const showVideo = video && view.canVideo;
  const tracks = useMemo(
    () => [
      { key: "lyrics", label: "歌词" },
      ...(view.parts.length > 1 ? [{ key: "parts", label: `分P · ${view.parts.length}` }] : []),
      { key: "queue", label: `队列 · ${list.length}` },
    ],
    [list.length, view.parts.length],
  );

  useEffect(() => {
    resetForTrack();
  }, [item?.id, resetForTrack]);

  useEffect(() => {
    if (panel === "parts" && view.parts.length <= 1) setPanel("lyrics");
  }, [panel, setPanel, view.parts.length]);

  useEffect(() => {
    let cancelled = false;
    applyTint(document.documentElement, DEFAULT_TINT);
    if (view.cover) {
      void extractTintFromImage(view.cover).then(tint => {
        if (!cancelled) applyTint(document.documentElement, tint);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [view.cover]);

  useEffect(() => {
    if (view.canVideo) return;
    if (video) useStageUi.getState().setVideo(false);
  }, [video, view.canVideo]);

  const mode = MODE_META[playMode] ?? MODE_META[PlayMode.Loop];

  const download = async (kind: "audio" | "video" | "cover") => {
    close();
    if (!item) return;
    const title = item.pageTitle || item.title;
    if (kind === "cover") {
      const cover = item.pageCover || item.cover;
      if (!cover) {
        addToast({ title: "没有可下载的封面", color: "warning" });
        return;
      }
      try {
        const response = await fetch(cover);
        if (!response.ok) throw new Error(`状态码 ${response.status}`);
        const blob = await response.blob();
        const ext = blob.type?.split("/")[1] || "jpg";
        const link = document.createElement("a");
        const objectUrl = URL.createObjectURL(blob);
        link.href = objectUrl;
        link.download = `${title.replace(/[\\/:*?"<>|]/g, "_")}-cover.${ext}`;
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(objectUrl);
      } catch (error) {
        addToast({ title: "封面下载失败", description: error instanceof Error ? error.message : "", color: "danger" });
      }
      return;
    }
    await window.electron.addMediaDownloadTask({
      outputFileType: kind,
      title,
      cover: item.pageCover || item.cover,
      bvid: item.bvid,
      cid: item.cid,
      sid: kind === "audio" && item.type === "audio" ? item.sid : undefined,
    });
    addToast({ title: kind === "audio" ? "已添加下载任务" : "已添加视频下载任务", color: "success" });
  };

  const moreItems: StageMenuEntry[] = [
    { key: "fav", label: "收藏到收藏夹…", icon: "heart", onSelect: () => (close(), openFavoriteForCurrentTrack()) },
    { key: "audio", label: "下载音频", icon: "download", onSelect: () => void download("audio") },
    ...(item?.bvid
      ? [{ key: "video", label: "下载视频", icon: "video", onSelect: () => void download("video") } as const]
      : []),
    { key: "cover", label: "下载封面", icon: "image", onSelect: () => void download("cover") },
    { type: "separator" },
    ...(view.isVideo
      ? [
          {
            key: "like",
            label: "点赞",
            icon: "thumb",
            onSelect: () => {
              close();
              void useMusicFavStore.getState().toggleThumb();
            },
          } as const,
        ]
      : []),
    ...(item?.bvid
      ? [
          {
            key: "detail",
            label: "查看详情",
            icon: "info",
            onSelect: () => (close(), navigate(`/track/${item.bvid}`)),
          } as const,
        ]
      : []),
    {
      key: "open",
      label: "在 B 站打开",
      icon: "external",
      onSelect: () => {
        close();
        if (item?.bvid) window.electron.openExternal(`https://www.bilibili.com/video/${item.bvid}`);
      },
    },
  ];

  const modeItems: StageMenuEntry[] = [
    ...Object.entries(MODE_META).map(([value, meta]) => ({
      key: value,
      label: meta.label,
      icon: meta.icon,
      checked: Number(value) === playMode,
      onSelect: () => {
        setPlayMode(Number(value) as PlayMode);
        close();
      },
    })),
    { type: "separator" },
    {
      key: "keep-parts",
      label: "随机时保持分P顺序",
      checked: shouldKeepPagesOrder,
      onSelect: () => {
        setKeepPagesOrder(!shouldKeepPagesOrder);
        close();
      },
    },
  ];

  const speedItems: StageMenuEntry[] = SPEEDS.map(speed => ({
    key: String(speed),
    label: `${speed}×`,
    checked: speed === rate,
    onSelect: () => {
      setRate(speed);
      close();
    },
  }));

  if (!view.ready) {
    return (
      <aside className="stage is-idle" aria-label="舞台">
        <div className="stage-head">
          <span className="stage-status">舞台</span>
          <span className="sp" />
          <StageIconButton icon="collapse" label="收起舞台（工作灯）" onClick={() => setLights("work")} />
        </div>
        <div className="state" style={{ marginTop: 72 }}>
          <div className="state-ic">
            <StageIcon name="disc" size={22} />
          </div>
          <h3 className="state-title">舞台还暗着</h3>
          <p className="state-desc">在左侧挑一首曲目开始播放，这里会显示封面、歌词和接下来的队列。</p>
          <div className="state-actions">
            <StageButton variant="lamp" onClick={() => navigate("/")}>
              去发现音乐
            </StageButton>
          </div>
        </div>
      </aside>
    );
  }

  const menuWidth = menu?.kind === "volume" ? 220 : 204;
  const menuLeft = menu ? Math.max(8, Math.min(menu.x, window.innerWidth - menuWidth - 8)) : 0;
  const menuTop = menu ? Math.max(8, menu.y - 40) : 0;
  const panelStyle: CSSProperties | undefined = menu
    ? menu.kind === "volume"
      ? {
          position: "fixed",
          left: Math.max(8, Math.min(menu.x - 180, window.innerWidth - menuWidth - 8)),
          top: menu.y - 60,
          width: 220,
        }
      : { position: "fixed", left: menuLeft, top: menuTop }
    : undefined;

  return (
    <aside
      className={classNames("stage", isDark && `show-${panel}`, isDark && showVideo && !videoPanel && "video-on")}
      data-mode={lights}
      aria-label="舞台"
    >
      <div className="stage-head">
        {isDark ? (
          <>
            <span className="sp" />
            {showVideo && (
              <StageIconButton
                icon="lyrics"
                label={videoPanel ? "收起歌词与队列" : "展开歌词与队列"}
                pressed={videoPanel}
                onClick={() => setVideoPanel(!videoPanel)}
              />
            )}
            {view.canVideo && (
              <StageIconButton
                icon="video"
                label={showVideo ? "显示封面" : "显示视频画面"}
                pressed={showVideo}
                onClick={toggleVideo}
              />
            )}
            <StageIconButton icon="mini" label="迷你播放器" onClick={() => void toggleMiniMode()} />
            <span className="demo-sep" />
            <StageIconButton icon="collapse" label="回到场灯（显示浏览区）" onClick={() => setLights("house")} />
          </>
        ) : (
          <>
            <span className="stage-status">{isPlaying ? "正在播放" : "已暂停"}</span>
            <span className="sp" />
            <StageIconButton icon="expand" label="暗场（舞台独占整窗）" onClick={() => setLights("dark")} />
            <StageIconButton icon="collapse" label="收起舞台（工作灯）" onClick={() => setLights("work")} />
          </>
        )}
      </div>

      <div className="stage-body">
        <div className="stage-cover">
          {showVideo ? (
            <StageVideo item={item} isPlaying={isPlaying} rate={rate} />
          ) : (
            <StageCover src={view.cover} alt={view.title} hue={hueOf(item)} seed={(item?.title.length ?? 0) % 4} />
          )}
          {view.canVideo && (
            <div className="stage-switch">
              <button type="button" aria-pressed={!showVideo} onClick={() => video && toggleVideo()}>
                封面
              </button>
              <button type="button" aria-pressed={showVideo} onClick={() => !video && toggleVideo()}>
                视频
              </button>
            </div>
          )}
        </div>
        <div className="stage-info">
          <div className="stage-title" title={view.title}>
            {view.title}
          </div>
          <div className="stage-by">
            {view.isLocal ? (
              <>
                <StageIcon name="disc" size={14} />
                <span>
                  本地文件
                  {item?.audioUrl?.split(".").pop() && !item.audioUrl.includes("://")
                    ? ` · ${item.audioUrl.split(".").pop()?.toUpperCase()}`
                    : ""}
                </span>
              </>
            ) : item?.ownerMid ? (
              <button
                type="button"
                className="link"
                title="查看创作者"
                onClick={() => navigate(`/user/${item.ownerMid}`)}
              >
                {view.creator}
              </button>
            ) : (
              <span>{view.creator}</span>
            )}
            <StageTag variant={item?.isLossless ? "lamp" : "default"}>{view.quality}</StageTag>
            {view.parts.length > 1 && (
              <button type="button" className="link stage-part num" onClick={() => setPanel("parts")}>
                第 {view.item?.pageIndex ?? 1}/{view.partCount} 集
              </button>
            )}
          </div>
        </div>
        <StageProgress currentTime={view.currentTime} duration={view.duration} onSeek={seek} />
        <div className="stage-transport">
          <StageIconButton icon={mode.icon} label={mode.label} onClick={event => open("mode", event)} />
          <button type="button" className="tp" aria-label="上一首" onClick={() => void previous()}>
            <StageIcon name="prev" size={18} />
          </button>
          <button
            type="button"
            className="tp tp-main"
            aria-label={isPlaying ? "暂停" : "播放"}
            onClick={() => void togglePlay()}
          >
            <StageIcon name={isPlaying ? "pause" : "play"} size={22} />
          </button>
          <button type="button" className="tp" aria-label="下一首" onClick={() => void next()}>
            <StageIcon name="next" size={18} />
          </button>
          <StageIconButton
            icon={isMuted || volume === 0 ? "mute" : "volume"}
            label={`音量 ${isMuted ? "已静音" : Math.round(volume * 100) + "%"}`}
            onClick={event => open("volume", event)}
          />
        </div>
        <div className="stage-tools">
          <StageIconButton icon="lyrics" label="歌词" pressed={panel === "lyrics"} onClick={() => setPanel("lyrics")} />
          {view.isLocal ? (
            <span className="tool-spacer" />
          ) : (
            <StageIconButton icon="heart" label="收藏到收藏夹" onClick={openFavoriteForCurrentTrack} />
          )}
          {view.isLocal ? (
            <span className="tool-spacer" />
          ) : (
            <StageIconButton icon="download" label="下载" onClick={() => void download("audio")} />
          )}
          <StageIconButton icon="speed" label={`倍速 ${rate}×`} onClick={event => open("speed", event)} />
          <StageIconButton icon="more" label="更多" onClick={event => open("more", event)} />
        </div>
      </div>

      <div className="stage-panel">
        <StageTabs items={tracks} active={panel} onChange={key => setPanel(key as typeof panel)} label="舞台面板" />
        <div className="dark-cols">
          <button type="button" aria-pressed={panel === "queue"} onClick={() => setPanel("queue")}>
            队列
          </button>
          {view.parts.length > 1 && (
            <button type="button" aria-pressed={panel === "parts"} onClick={() => setPanel("parts")}>
              分P
            </button>
          )}
        </div>
        <div className={classNames("panel-scroll", panel !== "lyrics" && !isDark && "off")} data-panel="lyrics">
          <LyricsPanel item={item} currentTime={view.currentTime} onSeek={seek} />
        </div>
        {view.parts.length > 1 && (
          <div className={classNames("panel-scroll", panel !== "parts" && !isDark && "off")} data-panel="parts">
            <PartsPanel
              item={item}
              parts={view.parts}
              currentId={playId}
              query={partQuery}
              onQuery={setPartQuery}
              onPlay={part => void playListItem(part.id)}
            />
          </div>
        )}
        <div className={classNames("panel-scroll", panel !== "queue" && !isDark && "off")} data-panel="queue">
          <QueuePanel
            list={list}
            playId={playId}
            onPlay={item => void playListItem(item.id)}
            onNext={item => addToNext(toPlayItem(item))}
            onRemove={id => void removeQueueItem(id)}
            onClear={() => setConfirmClear(true)}
          />
        </div>
      </div>

      {menu?.kind === "mode" && <StageMenu items={modeItems} label="播放模式" style={panelStyle} />}
      {menu?.kind === "speed" && <StageMenu items={speedItems} label="倍速" style={panelStyle} />}
      {menu?.kind === "more" && <StageMenu items={moreItems} label="更多" style={panelStyle} />}
      {menu?.kind === "volume" && (
        <StagePopover style={panelStyle}>
          <div className="vol-pop">
            <StageIconButton
              icon={isMuted ? "mute" : "volume"}
              label={isMuted ? "取消静音" : "静音"}
              onClick={toggleMute}
            />
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((isMuted ? 0 : volume) * 100)}
              aria-label="音量"
              onChange={event => {
                if (isMuted) toggleMute();
                setVolume(Number(event.target.value) / 100);
              }}
            />
            <span className="num vol-value">{Math.round((isMuted ? 0 : volume) * 100)}%</span>
          </div>
        </StagePopover>
      )}
      {confirmClear && (
        <StageModal
          title="清空播放队列？"
          desc="队列里的曲目会被移除；收藏、下载与本地文件不受影响。"
          onClose={() => setConfirmClear(false)}
          actions={
            <>
              <StageButton variant="ghost" onClick={() => setConfirmClear(false)}>
                取消
              </StageButton>
              <StageButton
                variant="danger"
                onClick={() => {
                  clearQueue();
                  setConfirmClear(false);
                }}
              >
                清空队列
              </StageButton>
            </>
          }
        />
      )}
    </aside>
  );
};
