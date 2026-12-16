import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router";

import { addToast } from "@heroui/react";

import { adaptCreatorPostToTrack } from "@/adapters/track/creator";
import { executePlaylistBulkAction } from "@/features/playlist/bulk-actions";
import { StageTrackList, type StageTrackViewMode } from "@/features/stage/track-list";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { getSpaceWbiArcSearch, type SpaceArcVListItem } from "@/service/space-wbi-arc-search";
import { useSettings } from "@/store/settings";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageField, StageSelect } from "@/ui/stage/primitives";

const VideoPost = () => {
  const { id } = useParams();
  const displayMode = useSettings(state => state.displayMode);
  const { menu, open, close } = useStageMenu();
  const [inputValue, setInputValue] = useState("");

  const [keyword, setKeyword] = useState("");
  const [order, setOrder] = useState("pubdate");

  const [items, setItems] = useState<SpaceArcVListItem[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [total, setTotal] = useState(0);

  const pageRef = useRef(1);

  const fetchData = useCallback(
    async (pn: number = 1) => {
      if (!id) return;

      const res = await getSpaceWbiArcSearch({
        mid: Number(id),
        ps: 30,
        pn,
        keyword: keyword?.trim() || undefined,
        order,
      });

      if (res.code === 0 && res.data?.list?.vlist) {
        const newItems = res.data.list.vlist;
        const totalCount = res.data.page?.count ?? 0;

        setTotal(totalCount);
        setItems(prev => {
          // 第一页重置，其他页追加
          const merged = pn === 1 ? newItems : [...prev, ...newItems];
          // 根据后端返回的总数与当前已加载数量判断是否还有更多
          setHasMore(merged.length < totalCount);
          return merged;
        });
      } else {
        setHasMore(false);
      }
    },
    [id, keyword, order],
  );

  // 当用户ID变化时，重置搜索条件
  useEffect(() => {
    if (id) {
      setKeyword("");
      setOrder("pubdate");
    }
  }, [id]);

  // Initial load or when filter changes
  useEffect(() => {
    if (!id) return;
    setItems([]);
    pageRef.current = 1;
    setHasMore(true);
    setTotal(0);
    setInitialLoading(true);
    fetchData(1).finally(() => {
      setInitialLoading(false);
    });
  }, [fetchData, id]);

  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      pageRef.current += 1;
      setLoadingMore(true);
      fetchData(pageRef.current).finally(() => {
        setLoadingMore(false);
      });
    }
  }, [loadingMore, hasMore, fetchData]);

  const handlePlayAll = useCallback(async () => {
    if (!id) {
      addToast({ title: "缺少用户信息", color: "warning" });
      return;
    }

    try {
      const pageSize = 50;
      const maxItems = 200;
      const firstRes = await getSpaceWbiArcSearch({
        mid: Number(id),
        ps: pageSize,
        pn: 1,
        keyword: keyword?.trim() || undefined,
        order,
      });

      if (firstRes.code !== 0 || !firstRes.data?.list?.vlist) {
        addToast({ title: "暂无可播放内容", color: "warning" });
        return;
      }

      const totalCount = firstRes.data.page?.count ?? 0;
      const collected: SpaceArcVListItem[] = [...firstRes.data.list.vlist];

      if (totalCount > pageSize && collected.length < maxItems) {
        const totalLimit = Math.min(totalCount || maxItems, maxItems);
        const totalPages = Math.ceil(totalLimit / pageSize);
        const tasks = Array.from({ length: totalPages - 1 }, (_, index) => {
          const pn = index + 2;
          return getSpaceWbiArcSearch({
            mid: Number(id),
            ps: pageSize,
            pn,
            keyword: keyword?.trim() || undefined,
            order,
          });
        });

        const results = await Promise.allSettled(tasks);
        results.forEach(result => {
          if (result.status === "fulfilled") {
            const res = result.value;
            if (res.code === 0 && res.data?.list?.vlist) {
              collected.push(...res.data.list.vlist);
            }
          }
        });
      }

      const limited = collected.slice(0, maxItems);
      const tracks = limited.map(adaptCreatorPostToTrack).filter(item => Boolean(item.sourceRef.bvid));

      if (!tracks.length) {
        addToast({ title: "暂无可播放内容", color: "warning" });
        return;
      }

      await executePlaylistBulkAction("play-all", tracks);
      addToast({
        title: `已添加 ${tracks.length} 首内容到播放列表`,
        description: "单次最多加载 200 首内容",
        color: "success",
      });
    } catch {
      addToast({ title: "播放列表生成失败", color: "danger" });
    }
  }, [id, keyword, order]);

  const sortItems: StageMenuEntry[] = [
    { key: "pubdate", label: "最新发布", checked: order === "pubdate", onSelect: () => (setOrder("pubdate"), close()) },
    { key: "click", label: "最多播放", checked: order === "click", onSelect: () => (setOrder("click"), close()) },
    { key: "stow", label: "最多收藏", checked: order === "stow", onSelect: () => (setOrder("stow"), close()) },
  ];

  return (
    <div>
      <div className="page-tools">
        <StageButton
          variant="lamp"
          icon="play"
          disabled={initialLoading || !items.length}
          onClick={() => void handlePlayAll()}
        >
          播放全部
        </StageButton>
        <span className="sec-count">共 {total} 首内容</span>
        <span className="sp" />
        <StageField
          type="search"
          value={inputValue}
          placeholder="搜索投稿"
          aria-label="搜索投稿"
          style={{ width: 200 }}
          onChange={event => setInputValue(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter") setKeyword(inputValue);
          }}
        />
        <StageSelect
          onClick={event => open("sort", event)}
          label={order === "pubdate" ? "最新发布" : order === "click" ? "最多播放" : "最多收藏"}
        />
      </div>
      {initialLoading ? (
        <StageSkeleton rows={6} />
      ) : !items.length ? (
        <StageState kind="empty" icon="music" title="还没有投稿" desc="这位创作者还没有发布音乐内容。" />
      ) : (
        <>
          <StageTrackList
            tracks={items.map(adaptCreatorPostToTrack)}
            view={
              (displayMode === "card" ? "grid" : displayMode === "compact" ? "compact" : "list") as StageTrackViewMode
            }
          />
          {hasMore && (
            <div className="load-more">
              <StageButton disabled={loadingMore} onClick={handleLoadMore}>
                {loadingMore ? "加载中…" : "加载更多"}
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
    </div>
  );
};

export default VideoPost;
