import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router";

import type { Track } from "@/domain/track";

import { toPlayItem } from "@/adapters/track/actions";
import {
  adaptNewMusicBannerToTrack,
  adaptNewMusicToTrack,
  adaptRankItemToTrack,
  dedupeTracks,
} from "@/adapters/track/recommendation";
import { hueFromString } from "@/features/stage/hue";
import { StageTrackList } from "@/features/stage/track-list";
import { getMusicComprehensiveWebRank } from "@/service/music-comprehensive-web-rank";
import { getNewMusic } from "@/service/web-interface-new-music";
import { getNewMusicBanner } from "@/service/web-interface-new-music-banner";
import { openLoginModal } from "@/store/login-modal";
import { usePlayList } from "@/store/play-list";
import { useUser } from "@/store/user";
import { StageCover } from "@/ui/stage/cover";
import { StageGuestBar, StageSection, StageSkeleton, StageState } from "@/ui/stage/display";
import { StageButton, StageTag } from "@/ui/stage/primitives";
import { hslChannels } from "@/ui/stage/tint";

const PAGE_SIZE = 12;

const MusicRecommend = () => {
  const navigate = useNavigate();
  const user = useUser(state => state.user);
  const [bannerTrack, setBannerTrack] = useState<Track | null>(null);
  const [newTracks, setNewTracks] = useState<Track[]>([]);
  const [rankTracks, setRankTracks] = useState<Track[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("请稍后重试");
  const requestSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setStatus("loading");
    setErrorMessage("请稍后重试");
    try {
      const [bannerRes, newMusicRes, rankRes] = await Promise.all([
        getNewMusicBanner(),
        getNewMusic(),
        getMusicComprehensiveWebRank({ pn: 1, ps: PAGE_SIZE }),
      ]);
      if (seq !== requestSeq.current) return;

      const banner =
        (bannerRes.data?.list ?? []).map((item, i) => adaptNewMusicBannerToTrack(item, `banner-${i}`))[0] ?? null;
      const songs = (newMusicRes.data?.list ?? []).map((item, i) => adaptNewMusicToTrack(item, `music-${i}`));
      const rank = (rankRes.data?.list ?? []).map((item, i) => adaptRankItemToTrack(item, `rank-${i}`));
      const visibleSongs = banner ? dedupeTracks([banner, ...songs]).slice(1) : dedupeTracks(songs);

      setBannerTrack(banner);
      setNewTracks(visibleSongs);
      setRankTracks(rank);
      setStatus("ready");
    } catch (error) {
      if (seq !== requestSeq.current) return;
      setBannerTrack(null);
      setNewTracks([]);
      setRankTracks([]);
      setErrorMessage(error instanceof Error ? error.message : "无法加载 B 站音乐推荐");
      setStatus("error");
    }
  }, []);

  useEffect(() => void load(), [load]);

  const heroHue = bannerTrack ? hueFromString(bannerTrack.id || bannerTrack.title) : 210;
  const heroStyle = { "--hero-a": hslChannels(heroHue, 60, 40) } as CSSProperties;

  const playAll = (tracks: Track[]) => {
    if (!tracks.length) return;
    void usePlayList.getState().playList(tracks.map(toPlayItem));
  };

  const hero = bannerTrack;
  const content = useMemo(() => {
    if (status === "loading") return <StageSkeleton kind="hero" />;
    if (status === "error") {
      return (
        <StageState
          kind="error"
          title="发现音乐加载失败"
          desc={`没能连上 B 站音乐中心：${errorMessage}`}
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void load()}>
              重新加载
            </StageButton>
          }
        />
      );
    }
    if (!bannerTrack && !newTracks.length && !rankTracks.length) {
      return (
        <StageState
          kind="empty"
          icon="compass"
          title="今天还没有新内容"
          desc="音乐中心暂时没有返回推荐曲目。去榜单或搜索看看。"
          actions={
            <>
              <StageButton variant="lamp" onClick={() => navigate("/chart")}>
                看音乐榜单
              </StageButton>
              <StageButton onClick={() => document.querySelector<HTMLInputElement>("#stage-q")?.focus()}>
                搜索
              </StageButton>
            </>
          }
        />
      );
    }
    return undefined;
  }, [bannerTrack, errorMessage, load, navigate, newTracks.length, rankTracks.length, status]);

  return (
    <div className="stage-page">
      {!user?.isLogin && status === "ready" && (
        <StageGuestBar
          action={
            <StageButton size="sm" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        >
          未登录也能浏览和播放。登录后可以收藏曲目、管理播放列表。
        </StageGuestBar>
      )}

      {content ?? (
        <>
          {hero && (
            <section className="hero" style={heroStyle}>
              <StageCover src={hero.cover} alt={hero.title} hue={heroHue} seed={heroHue % 4} />
              <div>
                <div className="hero-tag">
                  <StageTag variant="lamp">新碟推荐</StageTag>
                  <StageTag>B站音乐</StageTag>
                </div>
                <h1 className="hero-title">{hero.title}</h1>
                <p className="hero-by">
                  {hero.creator?.name ?? "未知创作者"} · {Math.floor((hero.duration ?? 0) / 60)}:
                  {String(Math.round((hero.duration ?? 0) % 60)).padStart(2, "0")}
                </p>
                <div className="hero-actions">
                  <StageButton
                    variant="lamp"
                    icon="play"
                    onClick={() => void usePlayList.getState().play(toPlayItem(hero))}
                  >
                    播放
                  </StageButton>
                  <StageButton icon="next" onClick={() => usePlayList.getState().addToNext(toPlayItem(hero))}>
                    下一首播放
                  </StageButton>
                  <StageButton icon="queue" onClick={() => usePlayList.getState().addList([toPlayItem(hero)])}>
                    加入队列
                  </StageButton>
                </div>
              </div>
            </section>
          )}

          <StageSection
            title="新歌"
            sub={`${newTracks.length} 首`}
            extra={
              <StageButton size="sm" variant="ghost" icon="play" onClick={() => playAll(newTracks)}>
                播放全部
              </StageButton>
            }
          >
            <StageTrackList tracks={newTracks} emptyText="新歌暂时没有内容。" />
          </StageSection>

          <StageSection
            title="综合推荐"
            sub={`${rankTracks.length} 首`}
            extra={
              <StageButton size="sm" variant="ghost" icon="play" onClick={() => playAll(rankTracks)}>
                播放全部
              </StageButton>
            }
          >
            <StageTrackList tracks={rankTracks} emptyText="综合推荐暂时没有内容。" />
          </StageSection>
        </>
      )}
    </div>
  );
};

export default MusicRecommend;
