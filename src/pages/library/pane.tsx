import { useCallback, useState } from "react";

import { addToast } from "@heroui/react";

import type { Track } from "@/domain/track";
import type { StageTrackViewMode } from "@/features/stage/track-list";
import type { CollectionDetailConfig } from "@/pages/video-collection/detail/types";
import type { FavoriteItem } from "@/store/favorite";

import { toMediaDownloadInfo } from "@/adapters/track/actions";
import { executePlaylistBulkAction } from "@/features/playlist/bulk-actions";
import { StageTrackList } from "@/features/stage/track-list";
import { useSeasonCollectionConfig } from "@/pages/video-collection/collections/use-config";
import { useCollectionDetail } from "@/pages/video-collection/detail/use-collection-detail";
import { useFavoriteCollectionConfig } from "@/pages/video-collection/favorites/use-config";
import { useSeriesCollectionConfig } from "@/pages/video-collection/series/use-config";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageIcon } from "@/ui/stage/icons";
import { StageButton, StageField, StageSegmented, StageSelect, StageTag } from "@/ui/stage/primitives";

/**
 * 「我的音乐」右栏：所选播放列表的内联内容。
 *
 * 数据源完全复用详情页的配置钩子（`use*CollectionConfig` + `useCollectionDetail`），
 * 因此排序、收藏夹内搜索、分页、失效标记与详情页同源；这里只补一层轻量外壳，
 * 不搬页头封面、编辑/删除等管理动作 —— 那些仍在 `/collection/:id`。
 */

const VIEW_ITEMS = [
  { key: "list", label: <StageIcon name="list" title="列表" />, ariaLabel: "列表" },
  { key: "grid", label: <StageIcon name="grid" title="网格" />, ariaLabel: "网格" },
  { key: "compact", label: <StageIcon name="rows" title="紧凑" />, ariaLabel: "紧凑" },
];

const PaneShell = <TMedia, TInfo>({ id, config }: { id: string; config: CollectionDetailConfig<TMedia, TInfo> }) => {
  const [view, setView] = useState<StageTrackViewMode>("list");
  const [keywordInput, setKeywordInput] = useState("");
  const {
    info,
    infoLoading,
    entries,
    filteredMedias,
    order,
    keyword,
    hasMore,
    listLoading,
    listError,
    listExpired,
    retryList,
    handleOrderChange,
    handleKeywordSearch,
    handleLoadMore,
  } = useCollectionDetail(id, config);

  const tracks = entries.map(entry => entry.track);

  /** 「播放全部 / 随机播放」作用域 = 当前播放列表（收藏夹会走全量接口）。 */
  const collectTracks = useCallback(async (): Promise<Track[]> => {
    const all = config.playAllTracks
      ? await config.playAllTracks(info)
      : filteredMedias
          .map(media => config.adaptToTrack(media))
          .filter((track): track is Track => track != null && track.invalid !== true);
    return all.filter(track => track.invalid !== true);
  }, [config, filteredMedias, info]);

  const onPlayAll = useCallback(
    async (shuffle: boolean) => {
      const all = await collectTracks();
      if (!all.length) {
        addToast({ title: "这个播放列表还没有可播放的内容", color: "warning" });
        return;
      }
      const items = shuffle ? all.toSorted(() => Math.random() - 0.5) : all;
      await executePlaylistBulkAction("play-all", items);
    },
    [collectTracks],
  );

  const onBatchDownload = useCallback(async () => {
    const all = await collectTracks();
    let count = 0;
    for (const track of all) {
      const task = toMediaDownloadInfo(track, "audio");
      if (!task) continue;
      await window.electron.addMediaDownloadTask(task);
      count += 1;
    }
    addToast({
      title: count ? `已添加 ${count} 个下载任务` : "没有可下载的内容",
      color: count ? "success" : "warning",
    });
  }, [collectTracks]);

  const header = config.header(info, filteredMedias);
  const total = header.mediaCount ?? filteredMedias.length;

  return (
    <div className="lib-pane-inner">
      <div className="lib-pane-head">
        <h2 className="lib-pane-title">{header.title ?? "播放列表"}</h2>
        <div className="lib-pane-meta">
          <StageTag>{total} 首</StageTag>
          {header.upName && <span className="lib-pane-by">{header.upName}</span>}
        </div>
      </div>

      <div className="lib-tools">
        <div className="inline-tools">
          <StageSelect
            label={config.orderOptions.find(option => option.key === order)?.label ?? "排序"}
            menuLabel="排序"
            ariaLabel="排序方式"
            items={config.orderOptions.map(option => ({
              key: option.key,
              label: option.label,
              checked: option.key === order,
            }))}
            onSelect={handleOrderChange}
          />
          <StageField
            className="lib-search"
            value={keywordInput}
            placeholder="在这个列表里搜索"
            aria-label="在这个列表里搜索"
            onChange={event => setKeywordInput(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter") handleKeywordSearch(keywordInput.trim());
            }}
          />
        </div>
        <div className="inline-tools lib-actions">
          <StageButton size="sm" variant="lamp" icon="play" aria-label="播放全部" onClick={() => void onPlayAll(false)}>
            播放全部
          </StageButton>
          <StageButton size="sm" icon="shuffle" aria-label="随机播放" onClick={() => void onPlayAll(true)}>
            随机播放
          </StageButton>
          <StageButton size="sm" icon="download" aria-label="批量下载" onClick={() => void onBatchDownload()}>
            批量下载
          </StageButton>
          <span className="sp" />
          <StageSegmented
            items={VIEW_ITEMS}
            active={view}
            onChange={key => setView(key as StageTrackViewMode)}
            label="显示样式"
          />
        </div>
      </div>

      {keyword && (
        <div className="inline-tools">
          <StageButton size="sm" variant="ghost" icon="close" onClick={() => handleKeywordSearch("")}>
            筛选：{keyword}
          </StageButton>
        </div>
      )}

      {listExpired ? (
        <StageState kind="error" title="登录已失效" desc="这个播放列表来自你的 B 站账户，登录过期后无法读取。" />
      ) : infoLoading && !tracks.length ? (
        <StageSkeleton rows={6} />
      ) : listError && !tracks.length ? (
        <StageState
          kind="error"
          title="列表读取失败"
          desc="这个列表可能已被删除或设为私密。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={retryList}>
              重新加载
            </StageButton>
          }
        />
      ) : !tracks.length ? (
        <StageState
          kind="empty"
          icon="inbox"
          title={keyword ? "没有匹配的曲目" : "这个播放列表还是空的"}
          desc={keyword ? `「${keyword}」在这个列表里没有结果。` : "在 B 站把它填满之后，这里会显示内容。"}
        />
      ) : (
        <>
          <StageTrackList tracks={tracks} view={view} head={view === "grid" ? undefined : ["#", "曲目", "时长"]} />
          {hasMore && (
            <div className="load-more">
              <StageButton disabled={listLoading} onClick={handleLoadMore}>
                {listLoading ? "加载中…" : "加载更多"}
              </StageButton>
            </div>
          )}
        </>
      )}
    </div>
  );
};

const FavoritePane = ({ id }: { id: string }) => <PaneShell id={id} config={useFavoriteCollectionConfig(id)} />;

const SeasonPane = ({ id }: { id: string }) => <PaneShell id={id} config={useSeasonCollectionConfig(id)} />;

const SeriesPane = ({ id }: { id: string }) => <PaneShell id={id} config={useSeriesCollectionConfig()} />;

export const LibraryPane = ({ item }: { item: FavoriteItem }) => {
  const id = String(item.id);
  if (item.source === "season") return <SeasonPane id={id} />;
  if (item.source === "series") return <SeriesPane id={id} />;
  return <FavoritePane id={id} />;
};
