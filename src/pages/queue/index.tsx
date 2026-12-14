import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { PlayMode } from "@/common/constants/audio";
import { buildQueueViewModel } from "@/features/player/queue";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { useModalStore } from "@/store/modal";
import { usePlayList } from "@/store/play-list";
import { StageCover } from "@/ui/stage/cover";
import { StagePageHead, StageState } from "@/ui/stage/display";
import { formatTime } from "@/ui/stage/format";
import { StageIcon } from "@/ui/stage/icons";
import { StageMenu, StageModal, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageIconButton, StageTabs } from "@/ui/stage/primitives";

const MODE_LABEL: Record<PlayMode, string> = {
  [PlayMode.Sequence]: "顺序播放",
  [PlayMode.Loop]: "列表循环",
  [PlayMode.Random]: "随机播放",
  [PlayMode.Single]: "单曲循环",
};

const MODE_ICON = {
  [PlayMode.Sequence]: "order",
  [PlayMode.Loop]: "loop",
  [PlayMode.Random]: "shuffle",
  [PlayMode.Single]: "one",
} as const;

const QueuePage = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const list = usePlayList(state => state.list);
  const playId = usePlayList(state => state.playId);
  const nextId = usePlayList(state => state.nextId);
  const playMode = usePlayList(state => state.playMode);
  const keepPages = usePlayList(state => state.shouldKeepPagesOrderInRandomPlayMode);
  const isPlaying = usePlayList(state => state.isPlaying);
  const [confirmClear, setConfirmClear] = useState(false);
  const { menu, open, close } = useStageMenu();
  const filter = params.get("source") ?? "all";
  const queue = useMemo(() => buildQueueViewModel(list, playId, nextId), [list, nextId, playId]);
  const filtered = useMemo(
    () =>
      queue.filter(row =>
        filter === "all" ? true : filter === "local" ? row.item.source === "local" : row.item.source !== "local",
      ),
    [filter, queue],
  );

  const tabItems = [
    { key: "all", label: "全部", count: queue.length },
    { key: "online", label: "音乐视频", count: queue.filter(row => row.item.source !== "local").length },
    { key: "local", label: "本地文件", count: queue.filter(row => row.item.source === "local").length },
  ];

  const modeItems: StageMenuEntry[] = [
    ...Object.entries(MODE_LABEL).map(([value, label]) => ({
      key: value,
      label,
      icon: MODE_ICON[Number(value) as PlayMode],
      checked: Number(value) === playMode,
      onSelect: () => {
        usePlayList.getState().setPlayMode(Number(value) as PlayMode);
        close();
      },
    })),
    { type: "separator" },
    {
      key: "keep",
      label: "随机时保持分P顺序",
      checked: keepPages,
      onSelect: () => {
        usePlayList.getState().setShouldKeepPagesOrderInRandomPlayMode(!keepPages);
        close();
      },
    },
  ];

  const head = (
    <StagePageHead
      title="播放队列"
      sub={`共 ${queue.length} 首 · 在线曲目与本地文件在同一个队列里`}
      actions={
        <>
          <StageButton
            variant="lamp"
            icon="play"
            disabled={!filtered.length}
            onClick={() => {
              const first = filtered[0];
              if (first) void usePlayList.getState().playListItem(first.id);
            }}
          >
            播放全部
          </StageButton>
          <StageIconButton
            icon={MODE_ICON[playMode]}
            label={MODE_LABEL[playMode]}
            onClick={event => open("mode", event)}
          />
          <StageButton
            size="sm"
            variant="ghost"
            onClick={() => usePlayList.getState().setShouldKeepPagesOrderInRandomPlayMode(!keepPages)}
          >
            随机时保持分P顺序 · {keepPages ? "开" : "关"}
          </StageButton>
          <span className="sp" />
          <StageButton
            size="sm"
            variant="danger"
            icon="trash"
            disabled={!queue.length}
            onClick={() => setConfirmClear(true)}
          >
            清空队列
          </StageButton>
        </>
      }
    />
  );

  return (
    <div className="stage-page">
      {head}
      <StageTabs
        items={tabItems}
        active={filter}
        onChange={key => {
          const next = new URLSearchParams(params);
          if (key === "all") next.delete("source");
          else next.set("source", key);
          setParams(next, { replace: true });
        }}
        label="队列来源"
      />

      {!queue.length ? (
        <StageState
          kind="empty"
          icon="queue"
          title="队列已清空"
          desc="从音乐内容中添加歌曲，它们会按顺序在这里排队。"
          actions={
            <>
              <StageButton variant="lamp" onClick={() => navigate("/")}>
                去发现音乐
              </StageButton>
            </>
          }
        />
      ) : !filtered.length ? (
        <StageState
          kind="empty"
          icon="queue"
          title={`队列里没有${filter === "online" ? "音乐视频" : "本地文件"}`}
          desc="切换到「全部」查看其它来源的曲目。"
          actions={
            <StageButton variant="lamp" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              查看全部
            </StageButton>
          }
        />
      ) : (
        <>
          <div className="rows">
            {filtered.map((row, index) => {
              const current = row.item.id === playId;
              const originalIndex = list.findIndex(item => item.id === row.item.id);
              return (
                <div className={`row ${current ? "is-current" : ""}`} key={row.id} data-preview={row.id}>
                  <div className="row-lead">
                    {current ? (
                      <span className={`eq ${isPlaying ? "" : "paused"}`} aria-label="正在播放">
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : (
                      <span className="row-idx num">{index + 1}</span>
                    )}
                    <button
                      type="button"
                      className="row-play"
                      aria-label={`播放 ${row.title}`}
                      onClick={() => void usePlayList.getState().playListItem(row.item.id)}
                    >
                      <StageIcon name="play" size={14} />
                    </button>
                  </div>
                  <StageCover
                    src={row.cover}
                    alt={row.title}
                    hue={(row.title.length * 37) % 360}
                    className="row-cover"
                  />
                  <div className="row-main">
                    <div className="row-title">
                      <span className="t">{row.title}</span>
                      {row.item.source === "local" && <span className="tag">本地</span>}
                      {row.partLabel && <span className="tag">{row.partLabel}</span>}
                    </div>
                    <div className="row-sub">{row.artist}</div>
                  </div>
                  <div className="row-actions">
                    {!current && (
                      <StageIconButton
                        icon="next"
                        label="下一首播放"
                        onClick={() => usePlayList.getState().addToNext(row.item)}
                      />
                    )}
                    {index < filtered.length - 1 && (
                      <StageIconButton
                        icon="arrowdown"
                        label="下移一位"
                        onClick={() => {
                          const target = filtered[index + 1];
                          if (target)
                            usePlayList.getState().reorder(
                              originalIndex,
                              list.findIndex(item => item.id === target.id),
                            );
                        }}
                      />
                    )}
                    {row.item.source !== "local" && (
                      <StageIconButton
                        icon="heart"
                        label="收藏到收藏夹"
                        onClick={() =>
                          useModalStore.getState().onOpenFavSelectModal({
                            rid: row.item.id,
                            type: row.item.type === "mv" ? 2 : 12,
                            title: row.item.title,
                          })
                        }
                      />
                    )}
                    <StageIconButton
                      icon="close"
                      label="移除"
                      onClick={() => usePlayList.getState().delPage(row.item.id)}
                    />
                  </div>
                  <div className="row-dur num">{formatTime(row.item.duration ?? 0)}</div>
                </div>
              );
            })}
          </div>
          <p className="sec-count" style={{ marginTop: 14 }}>
            用「下移一位」调整顺序 · 当前曲目用灯柱标出
          </p>
        </>
      )}

      {menu?.kind === "mode" && (
        <StageMenu
          items={modeItems}
          label="播放模式"
          style={{ position: "fixed", left: Math.max(8, menu.x), top: Math.max(8, menu.y - 40) }}
        />
      )}
      {confirmClear && (
        <StageModal
          title="清空播放队列？"
          desc="正在播放的内容也会停止，该操作无法撤销。"
          onClose={() => setConfirmClear(false)}
          actions={
            <>
              <StageButton variant="ghost" onClick={() => setConfirmClear(false)}>
                取消
              </StageButton>
              <StageButton
                variant="danger"
                onClick={() => {
                  usePlayList.getState().clear();
                  setConfirmClear(false);
                }}
              >
                清空队列
              </StageButton>
            </>
          }
        />
      )}
    </div>
  );
};

export default QueuePage;
