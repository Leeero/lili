import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import type { LibraryTile } from "@/features/library/model";

import { SessionExpiredError } from "@/common/utils/session";
import { buildLibraryTileGroups, filterVisibleFavorites } from "@/features/library/grouping";
import { executePlaylistBulkAction } from "@/features/playlist/bulk-actions";
import { loadAllPlaylistTracks, type PlaylistTrackSource } from "@/features/playlist/load-tracks";
import { hueFromString } from "@/features/stage/hue";
import { useFavoritesStore } from "@/store/favorite";
import { openLoginModal } from "@/store/login-modal";
import { useSettings } from "@/store/settings";
import { useUser } from "@/store/user";
import { StageCover } from "@/ui/stage/cover";
import { StagePageHead, StageSkeleton, StageState } from "@/ui/stage/display";
import { StageIcon } from "@/ui/stage/icons";
import { StageButton, StageTabs } from "@/ui/stage/primitives";

const TRACK_SOURCES = new Set<PlaylistTrackSource>(["favorite-folder", "season", "series"]);

const LibraryTileCard = ({
  tile,
  pending,
  onOpen,
  onPlay,
}: {
  tile: LibraryTile;
  pending: boolean;
  onOpen: () => void;
  onPlay: () => void;
}) => (
  <div
    className="tile"
    role="button"
    tabIndex={0}
    data-id={tile.key}
    aria-label={`${tile.title}，${tile.badge}`}
    onClick={onOpen}
    onKeyDown={event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onOpen();
      }
    }}
  >
    <div className="tile-cover">
      <StageCover
        src={tile.cover}
        alt={tile.title}
        hue={hueFromString(tile.key || tile.title)}
        seed={hueFromString(tile.key || tile.title) % 4}
      />
      <button
        type="button"
        className="tile-play"
        aria-label={`播放 ${tile.title}`}
        disabled={pending}
        onClick={event => {
          event.stopPropagation();
          onPlay();
        }}
      >
        <StageIcon name="play" size={16} />
      </button>
    </div>
    <div className="tile-title">{tile.title}</div>
    <div className="tile-sub">
      {tile.badge}
      {tile.meta ? ` · ${tile.meta}` : ""}
    </div>
  </div>
);

const Library = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "followed" ? "followed" : "created";
  const user = useUser(state => state.user);
  const createdFavorites = useFavoritesStore(state => state.createdFavorites);
  const collectedFavorites = useFavoritesStore(state => state.collectedFavorites);
  const seasonSeries = useFavoritesStore(state => state.seasonSeries);
  const updateCreatedFavorites = useFavoritesStore(state => state.updateCreatedFavorites);
  const updateCollectedFavorites = useFavoritesStore(state => state.updateCollectedFavorites);
  const updateSeasonSeries = useFavoritesStore(state => state.updateSeasonSeries);
  const hiddenLibraryKeys = useSettings(state => state.hiddenLibraryKeys);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [expired, setExpired] = useState(false);
  const [bulkPending, setBulkPending] = useState(false);

  const refresh = useCallback(async () => {
    if (!user?.mid) return;
    setLoading(true);
    setLoadError(false);
    setExpired(false);
    try {
      await Promise.all([
        updateCreatedFavorites(user.mid),
        updateCollectedFavorites(user.mid),
        updateSeasonSeries(user.mid),
      ]);
    } catch (error) {
      if (error instanceof SessionExpiredError) setExpired(true);
      else setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [updateCollectedFavorites, updateCreatedFavorites, updateSeasonSeries, user?.mid]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const loadTilesTracks = useCallback(async (tiles: LibraryTile[]) => {
    const remote = tiles.filter(tile => tile.source !== "local-dir" && TRACK_SOURCES.has(tile.source));
    const results = await Promise.allSettled(
      remote.map(tile => loadAllPlaylistTracks(tile.source as PlaylistTrackSource, String(tile.favorite?.id ?? ""))),
    );
    return results.flatMap(result => (result.status === "fulfilled" ? result.value : []));
  }, []);

  const playTiles = useCallback(
    async (tiles: LibraryTile[], shuffle: boolean) => {
      setBulkPending(true);
      try {
        const tracks = await loadTilesTracks(tiles);
        if (!tracks.length) return;
        const items = shuffle ? [...tracks].sort(() => Math.random() - 0.5) : tracks;
        await executePlaylistBulkAction("play-all", items);
      } finally {
        setBulkPending(false);
      }
    },
    [loadTilesTracks],
  );

  if (!user?.isLogin) {
    return (
      <div className="stage-page">
        <StageState
          kind="guest"
          title="登录后查看我的音乐"
          desc="你创建的收藏夹、合集和系列会以播放列表的形式出现在这里。"
          actions={
            <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        />
      </div>
    );
  }

  if (expired) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="登录已失效"
          desc="B 站账户的登录状态已过期，收藏夹暂时无法读取。"
          actions={
            <>
              <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
              <StageButton icon="refresh" onClick={() => void refresh()}>
                重新加载
              </StageButton>
            </>
          }
        />
      </div>
    );
  }

  if (loading && !createdFavorites.length && !collectedFavorites.length && !seasonSeries.length) {
    return (
      <div className="stage-page">
        <StagePageHead title="我的音乐" />
        <StageSkeleton kind="tiles" />
      </div>
    );
  }

  const visibleCreated = filterVisibleFavorites(createdFavorites, hiddenLibraryKeys ?? []);
  const visibleCollected = filterVisibleFavorites(collectedFavorites, hiddenLibraryKeys ?? []);
  const visibleSeasons = filterVisibleFavorites(seasonSeries, hiddenLibraryKeys ?? []);
  const groups = buildLibraryTileGroups(visibleCreated, visibleCollected, visibleSeasons, []);
  const created = groups.created;
  const followed = groups.followed;
  const hiddenCount =
    createdFavorites.length + collectedFavorites.length + seasonSeries.length - (created.length + followed.length);
  const visibleTiles = tab === "created" ? created : followed;
  const otherTab = tab === "created" ? "followed" : "created";

  const head = (
    <StagePageHead
      title="我的音乐"
      sub={`${created.length + followed.length} 个播放列表 · 本地音乐与下载在左轨单独进入`}
      actions={
        <>
          <StageButton
            variant="lamp"
            icon="play"
            disabled={bulkPending || !visibleTiles.length}
            onClick={() => void playTiles(visibleTiles, false)}
          >
            全部播放
          </StageButton>
          <StageButton
            icon="shuffle"
            disabled={bulkPending || !visibleTiles.length}
            onClick={() => void playTiles(visibleTiles, true)}
          >
            随机播放
          </StageButton>
          <span className="sp" />
          <StageButton size="sm" variant="ghost" icon="refresh" onClick={() => void refresh()}>
            刷新数据
          </StageButton>
        </>
      }
    />
  );

  const tabs = (
    <StageTabs
      items={[
        { key: "created", label: "我创建的", count: created.length },
        { key: "followed", label: "我追的", count: followed.length },
      ]}
      active={tab}
      onChange={key => navigate(`/library?tab=${key}`)}
      label="我的音乐分类"
    />
  );

  return (
    <div className="stage-page">
      {head}
      {tabs}
      {loading && !visibleTiles.length ? (
        <StageSkeleton kind="tiles" />
      ) : loadError ? (
        <StageState
          kind="error"
          title="音乐库加载失败"
          desc="没能读取你的收藏夹。登录状态可能已失效。"
          actions={
            <>
              <StageButton variant="lamp" icon="refresh" onClick={() => void refresh()}>
                重新加载
              </StageButton>
              <StageButton icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
            </>
          }
        />
      ) : !visibleTiles.length ? (
        <StageState
          kind="empty"
          icon="library"
          title={tab === "created" ? "还没有创建播放列表" : "还没有追别人的播放列表"}
          desc={
            tab === "created"
              ? "在 B 站收藏曲目时会自动进入默认收藏夹。也可以在播放列表详情里新建。"
              : "在别人的收藏夹或合集页点「收藏」，它就会出现在这里。"
          }
          actions={
            <>
              <StageButton variant="lamp" onClick={() => navigate(`/library?tab=${otherTab}`)}>
                去看「{otherTab === "created" ? "我创建的" : "我追的"}」
              </StageButton>
              <StageButton onClick={() => navigate("/")}>去发现音乐</StageButton>
            </>
          }
        />
      ) : (
        <>
          <div className="tiles">
            {visibleTiles.map(tile => (
              <LibraryTileCard
                key={tile.key}
                tile={tile}
                pending={bulkPending}
                onOpen={() => navigate(tile.href)}
                onPlay={() => void playTiles([tile], false)}
              />
            ))}
          </div>
          {hiddenCount > 0 && (
            <p className="sec-count" style={{ marginTop: 20 }}>
              已隐藏 {hiddenCount} 个播放列表 · 在「设置 → 常规 → 我的音乐显示」中恢复
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default Library;
