import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";

import { addToast } from "@heroui/react";

import { CollectionType } from "@/common/constants/collection";
import { hueFromString } from "@/features/stage/hue";
import { getSpaceSeasonsSeriesList } from "@/service/space-seasons-series-list";
import { StageCover } from "@/ui/stage/cover";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageButton } from "@/ui/stage/primitives";

interface VideoSeriesItem {
  id: number;
  title: string;
  cover: string;
  ctime: number;
  total: number;
  type: CollectionType;
}

/** 个人空间视频合集和系列 */
const VideoSeries = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [list, setList] = useState<VideoSeriesItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchPage = useCallback(
    async (pn: number) => {
      if (!id) return { items: [], total: 0 };
      const res = await getSpaceSeasonsSeriesList({
        mid: Number(id),
        page_size: 20,
        page_num: pn,
        web_location: "0.0",
      });

      const seasonsList =
        res?.data?.items_lists?.seasons_list?.map(item => ({
          id: item.meta.season_id,
          title: item.meta.name,
          cover: item.meta.cover,
          ctime: item.meta.ptime,
          total: item.meta.total,
          type: CollectionType.VideoCollections,
        })) ?? [];
      const seriesList =
        res?.data?.items_lists?.series_list?.map(item => ({
          id: item.meta.series_id,
          title: item.meta.name,
          cover: item.meta.cover,
          total: item.meta.total,
          ctime: item.meta.ctime,
          type: CollectionType.VideoSeries,
        })) ?? [];

      const items: VideoSeriesItem[] = [...seasonsList, ...seriesList];
      const total = res?.data?.items_lists?.page?.total ?? 0;

      return { items, total };
    },
    [id],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    try {
      setLoadingMore(true);
      const nextPage = page + 1;
      const { items, total } = await fetchPage(nextPage);
      setList(prev => {
        const newList = [...prev, ...items];
        setHasMore(newList.length < total);
        return newList;
      });
      setPage(nextPage);
    } catch {
      addToast({ title: "加载更多失败", color: "danger" });
    } finally {
      setLoadingMore(false);
    }
  }, [page, loadingMore, hasMore, fetchPage]);

  const retryInitial = useCallback(async () => {
    if (!id) return;
    try {
      setInitialLoading(true);
      setPage(1);
      const { items, total } = await fetchPage(1);
      setList(items);
      setHasMore(items.length < total);
    } catch {
      addToast({ title: "加载失败", color: "danger" });
    } finally {
      setInitialLoading(false);
    }
  }, [fetchPage, id]);

  useEffect(() => {
    retryInitial();
  }, [retryInitial]);

  if (initialLoading) {
    return <StageSkeleton kind="tiles" />;
  }

  if (!list.length) {
    return <StageState kind="empty" icon="library" title="暂无合集或系列" desc="这位创作者还没有创建合集或系列。" />;
  }

  return (
    <>
      <div className="tiles">
        {list.map(item => (
          <div
            className="tile"
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => navigate(`/collection/${item.id}?type=${item.type}`)}
            onKeyDown={event => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                navigate(`/collection/${item.id}?type=${item.type}`);
              }
            }}
          >
            <div className="tile-cover">
              <StageCover src={item.cover} alt={item.title} hue={hueFromString(String(item.id))} seed={item.id % 4} />
            </div>
            <div className="tile-title">{item.title}</div>
            <div className="tile-sub">
              {item.type === CollectionType.VideoCollections ? "合集" : "系列"} · {item.total} 个
            </div>
          </div>
        ))}
      </div>
      {hasMore && (
        <div className="load-more">
          <StageButton disabled={loadingMore} onClick={() => void loadMore()}>
            {loadingMore ? "加载中…" : "加载更多"}
          </StageButton>
        </div>
      )}
    </>
  );
};

export default VideoSeries;
