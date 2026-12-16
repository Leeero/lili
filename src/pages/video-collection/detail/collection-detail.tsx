import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { addToast } from "@heroui/react";

import type { Track } from "@/domain/track";

import { toMediaDownloadInfo } from "@/adapters/track/actions";
import { CollectionType } from "@/common/constants/collection";
import { isPrivateFav } from "@/common/utils/fav";
import { SessionExpiredError } from "@/common/utils/session";
import { executePlaylistBulkAction } from "@/features/playlist/bulk-actions";
import { hueFromString } from "@/features/stage/hue";
import { StageTrackList, type StageTrackViewMode } from "@/features/stage/track-list";
import { executeTrackAction, type TrackActionKey } from "@/features/track/actions";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { openLoginModal } from "@/store/login-modal";
import { StageAvatar, StageCover } from "@/ui/stage/cover";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageIcon } from "@/ui/stage/icons";
import { StageMenu, StageModal, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageSegmented, StageSelect, StageTag } from "@/ui/stage/primitives";

import type { CollectionDetailConfig } from "./types";

import { useCollectionDetail } from "./use-collection-detail";

const TYPE_LABEL: Record<CollectionType, string> = {
  [CollectionType.Favorite]: "收藏夹",
  [CollectionType.VideoCollections]: "合集",
  [CollectionType.VideoSeries]: "系列",
};

const VIEW_ITEMS = [
  { key: "list", label: <StageIcon name="list" title="列表" />, ariaLabel: "列表" },
  { key: "grid", label: <StageIcon name="grid" title="网格" />, ariaLabel: "网格" },
  { key: "compact", label: <StageIcon name="rows" title="紧凑" />, ariaLabel: "紧凑" },
];

export const CollectionDetail = <TMedia, TInfo>({
  id,
  config,
}: {
  id: string | undefined;
  config: CollectionDetailConfig<TMedia, TInfo>;
}) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const keywordParam = searchParams.get("key") ?? "";
  const [descOpen, setDescOpen] = useState(false);
  const [view, setView] = useState<StageTrackViewMode>("list");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { menu, open, close } = useStageMenu();

  const {
    info,
    infoLoading,
    order,
    entries,
    filteredMedias,
    hasMore,
    listLoading,
    listError,
    listExpired,
    infoError,
    refreshInfo,
    retryList,
    handleOrderChange,
    handleKeywordSearch,
    handleLoadMore,
  } = useCollectionDetail(id, config);

  useEffect(() => {
    handleKeywordSearch(keywordParam);
    // 只在顶栏筛选词变化时重查；排序变化由 handleOrderChange 自己处理。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keywordParam]);

  const headerProps = config.header(info, filteredMedias);
  const isCreatedBySelf = config.isCreatedBySelf?.(info) ?? false;
  const isFavorite = config.favoriteToggle?.isFavorite(info) ?? false;
  const editAction = config.editAction?.();
  const coverHue = hueFromString(String(headerProps.title ?? id ?? "playlist"));

  const tracks = useMemo(
    () => entries.map(entry => entry.track).filter((track): track is Track => Boolean(track)),
    [entries],
  );

  const onPlayAll = useCallback(async () => {
    const tracks = config.playAllTracks
      ? await config.playAllTracks(info)
      : filteredMedias
          .map(media => config.adaptToTrack(media))
          .filter((track): track is Track => track != null && track.invalid !== true);
    if (tracks.length) await executePlaylistBulkAction("play-all", tracks);
  }, [config, filteredMedias, info]);

  const onBatchDownload = useCallback(async () => {
    const tracks = config.playAllTracks
      ? await config.playAllTracks(info)
      : filteredMedias
          .map(media => config.adaptToTrack(media))
          .filter((track): track is Track => track != null && track.invalid !== true);
    let count = 0;
    for (const track of tracks) {
      const task = toMediaDownloadInfo(track, "audio");
      if (!task) continue;
      await window.electron.addMediaDownloadTask(task);
      count += 1;
    }
    if (count) addToast({ title: `已添加 ${count} 个下载任务`, color: "success" });
  }, [config, filteredMedias, info]);

  const onAddToPlayList = useCallback(async () => {
    const tracks = config.playAllTracks
      ? await config.playAllTracks(info)
      : filteredMedias
          .map(media => config.adaptToTrack(media))
          .filter((track): track is Track => track != null && track.invalid !== true);
    if (tracks.length) await executePlaylistBulkAction("add-all", tracks);
  }, [config, filteredMedias, info]);

  const defaultMenuKeys = new Set([
    "play",
    "play-next",
    "add-to-playlist",
    "favorite",
    "download-audio",
    "download-video",
    "open-source",
    "detail",
    "bililink",
  ]);

  const extraMenuItems = (track: Track): StageMenuEntry[] => {
    const entry = entries.find(item => item.track.id === track.id);
    if (!entry) return [];
    return config
      .menuItems(entry.source, { isCreatedBySelf })
      .filter(item => !item.hidden && !defaultMenuKeys.has(item.key))
      .map(item => ({
        key: item.key,
        label: typeof item.label === "string" ? item.label : item.key,
        danger: item.color === "danger",
        onSelect: () => {
          close();
          void (async () => {
            const handled = await config.onMenuAction?.(item.key, entry.source, track);
            if (!handled) {
              await executeTrackAction(item.key === "bililink" ? "open-source" : (item.key as TrackActionKey), track);
            }
          })();
        },
      }));
  };

  const sortItems: StageMenuEntry[] = config.orderOptions.map(option => ({
    key: option.key,
    label: option.label,
    checked: option.key === order,
    onSelect: () => {
      handleOrderChange(option.key);
      close();
    },
  }));

  const moreItems: StageMenuEntry[] = [
    ...(config.deletePlaylist && isCreatedBySelf
      ? [
          {
            key: "delete",
            label: "删除播放列表",
            icon: "trash",
            danger: true,
            onSelect: () => {
              close();
              setConfirmDelete(true);
            },
          } as const,
        ]
      : []),
    ...(config.clearInvalid && isCreatedBySelf
      ? [
          {
            key: "clear",
            label: "清除失效内容",
            icon: "trash",
            danger: true,
            onSelect: () => {
              close();
              void config.clearInvalid?.();
            },
          } as const,
        ]
      : []),
  ];

  if (infoError instanceof SessionExpiredError || listExpired) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="登录已失效"
          desc="这个播放列表来自你的 B 站账户，登录状态过期后无法读取。"
          actions={
            <>
              <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
              <StageButton
                icon="refresh"
                onClick={() => {
                  void refreshInfo();
                  retryList();
                }}
              >
                重新加载
              </StageButton>
            </>
          }
        />
      </div>
    );
  }

  if (infoLoading && !info) {
    return (
      <div className="stage-page">
        <StageSkeleton rows={6} />
      </div>
    );
  }

  if (!infoLoading && !info) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="播放列表读取失败"
          desc="这个列表可能已被删除或设为私密。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => window.location.reload()}>
              重新加载
            </StageButton>
          }
        />
      </div>
    );
  }

  if (!id) {
    return (
      <div className="stage-page">
        <StageState
          kind="empty"
          icon="library"
          title="找不到这个播放列表"
          desc="链接可能不完整。"
          actions={
            <StageButton variant="lamp" onClick={() => history.back()}>
              返回
            </StageButton>
          }
        />
      </div>
    );
  }

  return (
    <div className="stage-page">
      <div className="pl-head">
        <div className="pl-cover-wrap">
          <StageCover
            src={headerProps.cover}
            alt={headerProps.title ?? "播放列表"}
            hue={coverHue}
            seed={coverHue % 4}
            style={{ boxShadow: "var(--shadow-playlist)" }}
          />
          {editAction && (
            <button type="button" className="pl-cover-edit" onClick={editAction.onEdit}>
              修改封面
            </button>
          )}
        </div>
        <div>
          <h1 className="pl-title">{headerProps.title ?? "未命名播放列表"}</h1>
          <div className="pl-meta">
            <StageTag>{TYPE_LABEL[config.collectionType]}</StageTag>
            {config.collectionType === CollectionType.Favorite && (
              <StageTag>{isPrivateFav(headerProps.attr ?? 0) ? "私密" : "公开"}</StageTag>
            )}
            <StageTag>{headerProps.mediaCount ?? filteredMedias.length} 首</StageTag>
            {headerProps.upMid !== undefined && (
              <>
                <StageAvatar name={headerProps.upName || "我"} size={20} hue={coverHue} />
                <button type="button" className="link" onClick={() => navigate(`/user/${headerProps.upMid}`)}>
                  {headerProps.upName || "我"}
                </button>
              </>
            )}
          </div>
          {headerProps.desc && (
            <p className={`pl-desc ${descOpen ? "open" : ""}`}>
              {headerProps.desc}{" "}
              <button type="button" className="link" onClick={() => setDescOpen(value => !value)}>
                {descOpen ? "收起" : "展开全文"}
              </button>
            </p>
          )}
          <div className="page-actions">
            <StageButton variant="lamp" icon="play" onClick={() => void onPlayAll()}>
              播放全部
            </StageButton>
            <StageButton icon="queue" onClick={() => void onAddToPlayList()}>
              添加到播放列表
            </StageButton>
            {config.favoriteToggle && (
              <StageButton icon="heart" onClick={() => void config.favoriteToggle?.toggle(info)}>
                {isFavorite ? "已收藏" : "收藏"}
              </StageButton>
            )}
            {moreItems.length > 0 && (
              <StageButton icon="more" onClick={event => open("more", event)}>
                更多
              </StageButton>
            )}
          </div>
        </div>
      </div>

      {!(listError && !tracks.length) && (
        <div className="inline-tools">
          {keywordParam && (
            <StageButton size="sm" variant="ghost" icon="close" onClick={() => handleKeywordSearch("")}>
              筛选：{keywordParam}
            </StageButton>
          )}
          <StageSelect
            onClick={event => open("sort", event)}
            label={config.orderOptions.find(option => option.key === order)?.label ?? "排序"}
          />
          <span className="sp" />
          <StageButton size="sm" icon="download" onClick={() => void onBatchDownload()}>
            批量下载
          </StageButton>
          <StageSegmented
            items={VIEW_ITEMS}
            active={view}
            onChange={key => setView(key as StageTrackViewMode)}
            label="显示样式"
          />
        </div>
      )}

      {listError && !tracks.length ? (
        <StageState
          kind="error"
          title="播放列表读取失败"
          desc="这个列表可能已被删除或设为私密。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={retryList}>
              重新加载
            </StageButton>
          }
        />
      ) : listLoading && !tracks.length ? (
        <StageSkeleton rows={6} />
      ) : !tracks.length ? (
        <StageState
          kind="empty"
          icon="library"
          title={keywordParam ? "没有匹配的曲目" : "这个播放列表是空的"}
          desc={
            keywordParam ? `「${keywordParam}」在列表里没有结果。` : "在 B 站把曲目收藏到这个收藏夹，它们会出现在这里。"
          }
          actions={
            keywordParam ? (
              <StageButton variant="lamp" onClick={() => handleKeywordSearch("")}>
                清除搜索
              </StageButton>
            ) : (
              <StageButton variant="lamp" onClick={() => navigate("/")}>
                去发现音乐
              </StageButton>
            )
          }
        />
      ) : (
        <>
          <StageTrackList
            tracks={tracks}
            view={view}
            head={view === "grid" ? undefined : ["#", "曲目", "时长"]}
            extraMenuItems={extraMenuItems}
          />
          {hasMore && (
            <div className="load-more">
              <StageButton disabled={listLoading} onClick={handleLoadMore}>
                {listLoading ? "加载中…" : "加载更多"}
              </StageButton>
            </div>
          )}
        </>
      )}

      {menu?.kind === "sort" && (
        <StageMenu
          items={sortItems}
          label="排序"
          style={{ position: "fixed", left: Math.max(8, menu.x), top: Math.max(8, menu.y - 40) }}
        />
      )}
      {menu?.kind === "more" && moreItems.length > 0 && (
        <StageMenu
          items={moreItems}
          label="更多"
          style={{ position: "fixed", left: Math.max(8, menu.x - 200), top: Math.max(8, menu.y - 40) }}
        />
      )}
      {editAction?.modal}
      {confirmDelete && (
        <StageModal
          title="删除这个播放列表？"
          desc="播放列表会从你的 B 站账户中删除，曲目本身不会被删除。"
          onClose={() => setConfirmDelete(false)}
          actions={
            <>
              <StageButton variant="ghost" onClick={() => setConfirmDelete(false)}>
                取消
              </StageButton>
              <StageButton
                variant="danger"
                onClick={() => {
                  setConfirmDelete(false);
                  void config.deletePlaylist?.();
                }}
              >
                删除
              </StageButton>
            </>
          }
        />
      )}
    </div>
  );
};
