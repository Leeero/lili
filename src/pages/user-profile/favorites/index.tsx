import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";

import { addToast } from "@heroui/react";

import { adaptCreatedFavoriteToPlaylist } from "@/adapters/playlist/favorite";
import { CollectionType } from "@/common/constants/collection";
import { hueFromString } from "@/features/stage/hue";
import { getFavFolderCreatedList, type FavFolderCreatedList } from "@/service/fav-folder-created-list";
import { StageCover } from "@/ui/stage/cover";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageButton } from "@/ui/stage/primitives";

/** 收藏夹 */
const Favorites = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [list, setList] = useState<FavFolderCreatedList[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const fetchPage = useCallback(
    async (pn: number) => {
      if (!id) return { items: [], total: 0 };
      const res = await getFavFolderCreatedList({
        up_mid: Number(id),
        ps: 20,
        pn,
      });
      const items = res?.data?.list ?? [];
      const total = res?.data?.count ?? 0;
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
      setLoadError(false);
      setPage(1);
      const { items, total } = await fetchPage(1);
      setList(items);
      setHasMore(items.length < total);
    } catch {
      setLoadError(true);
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

  if (loadError) {
    return (
      <StageState
        kind="error"
        title="收藏夹加载失败"
        actions={
          <StageButton variant="lamp" icon="refresh" onClick={() => void retryInitial()}>
            重新加载
          </StageButton>
        }
      />
    );
  }

  if (!list.length) {
    return <StageState kind="empty" icon="library" title="暂无公开收藏夹" desc="该用户还没有公开的音乐收藏夹。" />;
  }

  return (
    <>
      <div className="tiles">
        {list.map(item => {
          const playlist = adaptCreatedFavoriteToPlaylist(item);
          return (
            <div
              className="tile"
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/collection/${item.id}?type=${CollectionType.Favorite}`)}
              onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  navigate(`/collection/${item.id}?type=${CollectionType.Favorite}`);
                }
              }}
            >
              <div className="tile-cover">
                <StageCover
                  src={playlist.cover}
                  alt={playlist.title}
                  hue={hueFromString(String(item.id))}
                  seed={item.id % 4}
                />
              </div>
              <div className="tile-title">{playlist.title}</div>
              <div className="tile-sub">收藏夹 · {item.media_count ?? 0} 首</div>
            </div>
          );
        })}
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

export default Favorites;
