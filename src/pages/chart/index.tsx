import { useCallback, useEffect, useRef, useState } from "react";

import type { Track } from "@/domain/track";

import { toPlayItem } from "@/adapters/track/actions";
import { adaptRankItemToTrack, dedupeTracks } from "@/adapters/track/recommendation";
import { StageTrackList, type StageTrackViewMode } from "@/features/stage/track-list";
import { getMusicComprehensiveWebRank } from "@/service/music-comprehensive-web-rank";
import { openLoginModal } from "@/store/login-modal";
import { usePlayList } from "@/store/play-list";
import { useUser } from "@/store/user";
import { StageGuestBar, StagePageHead, StageSkeleton, StageState } from "@/ui/stage/display";
import { formatCount } from "@/ui/stage/format";
import { StageIcon } from "@/ui/stage/icons";
import { StageButton, StageSegmented } from "@/ui/stage/primitives";

const PAGE_SIZE = 20;

const VIEW_ITEMS = [
  { key: "list", label: <StageIcon name="list" title="列表" />, ariaLabel: "列表" },
  { key: "grid", label: <StageIcon name="grid" title="网格" />, ariaLabel: "网格" },
  { key: "compact", label: <StageIcon name="rows" title="紧凑" />, ariaLabel: "紧凑" },
];

const Chart = () => {
  const user = useUser(state => state.user);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("请稍后重试");
  const [view, setView] = useState<StageTrackViewMode>("list");
  const requestSeq = useRef(0);
  const loadingMoreRef = useRef(false);
  const loadMoreFailedRef = useRef(false);

  const load = useCallback(async (nextPage: number, append: boolean) => {
    const seq = ++requestSeq.current;

    if (append) {
      loadingMoreRef.current = true;
      loadMoreFailedRef.current = false;
      setLoadingMore(true);
      setLoadMoreError(false);
    } else {
      loadingMoreRef.current = false;
      loadMoreFailedRef.current = false;
      setStatus("loading");
      setLoadMoreError(false);
      setErrorMessage("请稍后重试");
    }

    try {
      const res = await getMusicComprehensiveWebRank({ pn: nextPage, ps: PAGE_SIZE });
      if (seq !== requestSeq.current) return;
      if (res.code !== 0) throw new Error(res.message || `B站接口返回 ${res.code}`);
      const list = res.data?.list ?? [];
      const adapted = list.map((item, i) => adaptRankItemToTrack(item, `chart-${nextPage}-${i}`));
      if (append) setTracks(prev => dedupeTracks([...prev, ...adapted]));
      else setTracks(adapted);
      setPage(nextPage);
      setHasMore(list.length >= PAGE_SIZE);
      setStatus("ready");
    } catch (error) {
      if (seq !== requestSeq.current) return;
      if (!append) {
        setTracks([]);
        setErrorMessage(error instanceof Error ? error.message : "无法加载榜单");
        setStatus("error");
      } else {
        loadMoreFailedRef.current = true;
        setLoadMoreError(true);
      }
    } finally {
      if (seq === requestSeq.current) {
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    }
  }, []);

  useEffect(() => void load(1, false), [load]);

  const loadMore = useCallback(() => {
    if (status !== "ready" || loadingMoreRef.current || loadMoreFailedRef.current || !hasMore || loadMoreError) return;
    void load(page + 1, true);
  }, [status, hasMore, loadMoreError, page, load]);

  const playAll = useCallback(() => {
    if (!tracks.length) return;
    void usePlayList.getState().playList(tracks.map(toPlayItem));
  }, [tracks]);

  const head = (
    <StagePageHead
      title="音乐榜单"
      sub="B 站音乐综合榜，按热度排序。榜单每日更新，名次来自 B 站。"
      actions={
        <>
          <StageButton variant="lamp" icon="play" disabled={!tracks.length} onClick={playAll}>
            {tracks.length === 0
              ? "播放全部"
              : hasMore
                ? `播放已载入 ${tracks.length} 首`
                : `播放全部 ${tracks.length} 首`}
          </StageButton>
          <span className="sp" />
          <StageSegmented
            items={VIEW_ITEMS}
            active={view}
            onChange={key => setView(key as StageTrackViewMode)}
            label="显示样式"
          />
        </>
      }
    />
  );

  return (
    <div className="stage-page">
      {head}
      {!user?.isLogin && status === "ready" && (
        <StageGuestBar
          action={
            <StageButton size="sm" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        >
          未登录可以浏览和播放榜单。收藏曲目需要先登录。
        </StageGuestBar>
      )}

      {status === "loading" && <StageSkeleton rows={8} />}

      {status === "error" && (
        <StageState
          kind="error"
          title="榜单加载失败"
          desc={errorMessage}
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void load(1, false)}>
              重新加载
            </StageButton>
          }
        />
      )}

      {status === "ready" && tracks.length === 0 && (
        <StageState
          kind="empty"
          icon="chart"
          title="榜单暂时是空的"
          desc="B 站还没有返回排行数据。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void load(1, false)}>
              重新加载
            </StageButton>
          }
        />
      )}

      {status === "ready" && tracks.length > 0 && (
        <>
          <StageTrackList
            tracks={tracks}
            view={view}
            rank={view !== "grid"}
            head={view === "grid" ? undefined : ["名次", "曲目", "播放量", "时长"]}
            columns={
              view === "grid"
                ? undefined
                : [
                    {
                      key: "plays",
                      width: 72,
                      node: track => (
                        <span className="num">{track.playCount ? formatCount(track.playCount) : "—"}</span>
                      ),
                    },
                  ]
            }
            tileSub={track => (track.playCount ? `${formatCount(track.playCount)} 次播放` : "—")}
          />
          {loadMoreError && (
            <div className="load-more" role="alert">
              <span className="sec-count">加载更多失败</span>
              <StageButton
                size="sm"
                onClick={() => {
                  setLoadMoreError(false);
                  loadingMoreRef.current = false;
                  loadMoreFailedRef.current = false;
                  void load(page + 1, true);
                }}
              >
                重试
              </StageButton>
            </div>
          )}
          {!loadMoreError && hasMore && (
            <div className="load-more">
              <StageButton disabled={loadingMore} onClick={loadMore}>
                {loadingMore ? "加载中…" : "加载更多"}
              </StageButton>
            </div>
          )}
          {!hasMore && (
            <p className="sec-count" style={{ marginTop: 20, textAlign: "center" }}>
              已显示全部 {tracks.length} 首
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default Chart;
