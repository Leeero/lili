import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { filesize } from "filesize";

import { formatMillisecond } from "@/common/utils/time";
import { createLocalTrackEntries, filterLocalMusic, getLocalDirectoryName } from "@/features/local-music/model";
import { executePlaylistBulkAction } from "@/features/playlist/bulk-actions";
import { toStageTrack } from "@/features/stage/track-adapter";
import { executeTrackAction } from "@/features/track/actions";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { useModalStore } from "@/store/modal";
import { usePlayList } from "@/store/play-list";
import { useSettings } from "@/store/settings";
import { StagePageHead, StageRows, StageSkeleton, StageState, type StageRowColumn } from "@/ui/stage/display";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageTabs } from "@/ui/stage/primitives";

const LocalMusicPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const localDirs = useSettings(state => state.localMusicDirs);
  const updateSettings = useSettings(state => state.update);
  const playId = usePlayList(state => state.playId);
  const isPlaying = usePlayList(state => state.isPlaying);
  const [items, setItems] = useState<LocalMusicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const { menu, open, close } = useStageMenu();

  const directoryIndex = searchParams.get("dir") ?? "all";
  const selectedDir = directoryIndex === "all" ? "all" : localDirs[Number(directoryIndex)] || "all";
  const keyword = searchParams.get("key") ?? "";

  const scan = useCallback(async () => {
    if (!localDirs.length) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    try {
      setItems(await window.electron.scanLocalMusic(localDirs));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [localDirs]);

  useEffect(() => {
    void scan();
  }, [scan]);

  const filtered = useMemo(() => filterLocalMusic(items, selectedDir, keyword), [items, keyword, selectedDir]);
  const entries = useMemo(() => createLocalTrackEntries(filtered), [filtered]);
  const currentId = playId ? `local:${playId}` : undefined;

  const tabItems = [
    { key: "all", label: "全部目录", count: items.length },
    ...localDirs.map((dir, index) => ({
      key: String(index),
      label: getLocalDirectoryName(dir),
      count: items.filter(item => item.dir === dir).length,
    })),
  ];

  const addDirectory = async () => {
    const directory = await window.electron.selectDirectory("选择本地音乐目录");
    if (!directory) return;
    updateSettings({ localMusicDirs: Array.from(new Set([...localDirs, directory])) });
  };

  const playAll = (shuffle: boolean) => {
    const tracks = entries.map(entry => entry.track);
    if (tracks.length) {
      void executePlaylistBulkAction("play-all", shuffle ? [...tracks].sort(() => Math.random() - 0.5) : tracks);
    }
  };

  const deleteEntry = (id: string) => {
    const entry = entries.find(candidate => candidate.id === id);
    if (!entry) return;
    useModalStore.getState().onOpenConfirmModal({
      title: `删除“${entry.track.title}”`,
      description: "该操作会删除本地文件且不可恢复，请谨慎操作",
      confirmText: "删除",
      type: "danger",
      onConfirm: async () => {
        const deleted = await window.electron.deleteLocalMusicFile(entry.source.path);
        if (deleted) setItems(previous => previous.filter(item => item.path !== entry.source.path));
        return deleted;
      },
    });
  };

  const menuEntry = menu ? entries.find(entry => entry.id === menu.kind) : undefined;
  const menuItems: StageMenuEntry[] = menuEntry
    ? [
        {
          key: "play",
          label: "立即播放",
          icon: "play",
          onSelect: () => (close(), void executeTrackAction("play", menuEntry.track)),
        },
        {
          key: "next",
          label: "下一首播放",
          icon: "next",
          onSelect: () => (close(), void executeTrackAction("play-next", menuEntry.track)),
        },
        {
          key: "queue",
          label: "添加到播放列表",
          icon: "queue",
          onSelect: () => (close(), void executeTrackAction("add-to-playlist", menuEntry.track)),
        },
        { type: "separator" },
        {
          key: "open",
          label: "在文件夹中显示",
          icon: "folder",
          onSelect: () => (close(), void window.electron.showFileInFolder(menuEntry.source.path)),
        },
        {
          key: "delete",
          label: "从应用删除文件",
          icon: "trash",
          danger: true,
          onSelect: () => (close(), deleteEntry(menuEntry.id)),
        },
      ]
    : [];

  const stageTracks = entries.map(entry => ({
    ...toStageTrack(entry.track),
    creator: `${entry.source.dir} · ${entry.source.format.toUpperCase()} · ${filesize(entry.source.size, { standard: "si" })}`,
  }));
  const columns: StageRowColumn[] = [
    {
      key: "created",
      width: 96,
      node: track => {
        const entry = entries.find(item => item.id === track.id);
        return entry?.source.createdTime ? formatMillisecond(entry.source.createdTime) : "—";
      },
    },
  ];

  if (loading && !items.length)
    return (
      <div className="stage-page">
        <StageSkeleton rows={7} />
      </div>
    );
  if (loadError) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="扫描本地音乐失败"
          desc="目录可能已被移动，或没有读取权限。"
          actions={
            <>
              <StageButton variant="lamp" icon="refresh" onClick={() => void scan()}>
                重新扫描
              </StageButton>
              <StageButton icon="folder" onClick={() => void addDirectory()}>
                添加目录
              </StageButton>
            </>
          }
        />
      </div>
    );
  }
  if (!localDirs.length) {
    return (
      <div className="stage-page">
        <StageState
          kind="empty"
          icon="folder"
          title="还没有添加音乐目录"
          desc="添加一个存放音乐文件的文件夹，lili 会扫描其中的音频并加入这里。"
          actions={
            <StageButton variant="lamp" icon="folder" onClick={() => void addDirectory()}>
              添加目录
            </StageButton>
          }
        />
      </div>
    );
  }

  return (
    <div className="stage-page">
      <StagePageHead
        title="本地音乐"
        sub={`${items.length} 个文件 · 来自 ${localDirs.length} 个目录 · 与在线曲目进入同一个播放队列`}
        actions={
          <>
            <StageButton variant="lamp" icon="play" disabled={!entries.length} onClick={() => playAll(false)}>
              全部播放
            </StageButton>
            <StageButton icon="shuffle" disabled={!entries.length} onClick={() => playAll(true)}>
              随机播放
            </StageButton>
            <StageButton icon="refresh" onClick={() => void scan()}>
              重新扫描
            </StageButton>
            <StageButton icon="folder" onClick={() => void addDirectory()}>
              添加目录
            </StageButton>
          </>
        }
      />
      <StageTabs
        items={tabItems}
        active={directoryIndex}
        onChange={key => {
          const next = new URLSearchParams(searchParams);
          if (key === "all") next.delete("dir");
          else next.set("dir", key);
          setSearchParams(next, { replace: true });
        }}
        label="本地目录"
      />
      {!filtered.length ? (
        <StageState
          kind="empty"
          icon="search"
          title="当前筛选下没有文件"
          desc={keyword ? `「${keyword}」没有匹配的文件。` : "这个目录里没有扫描到音频文件。"}
          actions={
            <>
              <StageButton
                variant="lamp"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.delete("key");
                  setSearchParams(next, { replace: true });
                }}
              >
                清除搜索
              </StageButton>
              <StageButton icon="refresh" onClick={() => void scan()}>
                重新扫描
              </StageButton>
            </>
          }
        />
      ) : (
        <>
          <StageRows
            tracks={stageTracks}
            currentId={currentId}
            playing={isPlaying}
            head={["#", "曲目", "创建时间", "时长"]}
            rowProps={{
              columns,
              onAction: (action, track, event) => {
                const entry = entries.find(item => item.id === track.id);
                if (!entry) return;
                if (action === "menu") {
                  if (event) open(entry.id, event);
                  return;
                }
                if (action === "next") return void executeTrackAction("play-next", entry.track);
                if (action === "enqueue") return void executeTrackAction("add-to-playlist", entry.track);
              },
              onDoubleClick: track => {
                const entry = entries.find(item => item.id === track.id);
                if (entry) void executeTrackAction("play", entry.track);
              },
            }}
          />
          <p className="sec-count" style={{ marginTop: 14 }}>
            从应用删除文件会删除磁盘上的真实文件，且无法恢复。
          </p>
        </>
      )}
      {menu && menuEntry && (
        <StageMenu
          items={menuItems}
          label={menuEntry.track.title}
          style={{
            position: "fixed",
            left: Math.max(8, Math.min(menu.x, window.innerWidth - 212)),
            top: Math.max(8, menu.y - 40),
          }}
        />
      )}
    </div>
  );
};

export default LocalMusicPage;
