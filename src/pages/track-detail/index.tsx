import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";

import { addToast } from "@heroui/react";

import type { Track } from "@/domain/track";

import { getTrackSourceUrl, toFavoriteSelection, toMediaDownloadInfo, toPlayItem } from "@/adapters/track/actions";
import { stripHtml } from "@/common/utils/str";
import { formatDuration, formatSecondsToDate } from "@/common/utils/time";
import { hueFromString } from "@/features/stage/hue";
import { getWebInterfaceView, type Page as VideoPage, type WebInterfaceViewData } from "@/service/web-interface-view";
import { openLoginModal } from "@/store/login-modal";
import { useModalStore } from "@/store/modal";
import { usePlayList } from "@/store/play-list";
import { useUser } from "@/store/user";
import { StageAvatar, StageCover } from "@/ui/stage/cover";
import { StageGuestBar, StageSkeleton, StageState } from "@/ui/stage/display";
import { formatCount } from "@/ui/stage/format";
import { StageIcon } from "@/ui/stage/icons";
import { StageButton } from "@/ui/stage/primitives";

const adaptViewToTrack = (data: WebInterfaceViewData): Track => ({
  id: `bilibili-video:${data.bvid}`,
  source: "bilibili-video",
  title: data.title,
  cover: data.pic,
  creator: { id: String(data.owner.mid), name: data.owner.name, avatar: data.owner.face },
  duration: data.duration,
  playCount: data.stat.view,
  publishedAt: new Date(data.pubdate * 1000).toISOString(),
  sourceRef: { aid: String(data.aid), bvid: data.bvid, cid: String(data.cid) },
});

const num = (value?: number) => (typeof value === "number" ? formatCount(value) : "—");

const partTitle = (data: WebInterfaceViewData, page: VideoPage) =>
  page.page === 1 || !page.part ? data.title : `${data.title} · ${page.part}`;

const TrackDetail = () => {
  const { bvid } = useParams<{ bvid: string }>();
  const navigate = useNavigate();
  const user = useUser(state => state.user);
  const [detail, setDetail] = useState<WebInterfaceViewData>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [descExpanded, setDescExpanded] = useState(false);
  const partsRef = useRef<HTMLDivElement>(null);

  const currentBvid = usePlayList(state => state.list.find(item => item.id === state.playId)?.bvid);
  const currentCid = usePlayList(state => state.list.find(item => item.id === state.playId)?.cid);
  const isPlaying = usePlayList(state => state.isPlaying);
  const togglePlay = usePlayList(state => state.togglePlay);

  useEffect(() => {
    if (!bvid) {
      setLoading(false);
      setError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(false);
    setDetail(undefined);
    setDescExpanded(false);
    void getWebInterfaceView({ bvid })
      .then(res => {
        if (cancelled) return;
        if (res.code === 0) setDetail(res.data);
        else setError(true);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bvid, reloadKey]);

  const track = useMemo(() => (detail ? adaptViewToTrack(detail) : undefined), [detail]);
  const pages = detail?.pages ?? [];
  const description = useMemo(
    () => (detail ? stripHtml(detail.desc || detail.desc_v2?.map(item => item.raw_text).join("\n") || "") : ""),
    [detail],
  );
  const isThisVideo = Boolean(detail && currentBvid === detail.bvid);
  const activePage = isThisVideo ? pages.find(page => String(page.cid) === currentCid) : undefined;
  const showPause = isThisVideo && isPlaying;
  const coverHue = hueFromString(detail?.bvid || bvid || "track");

  const toPageTrack = (page: VideoPage): Track | undefined => {
    if (!track || !detail) return undefined;
    return {
      ...track,
      id: `${track.id}:p${page.page}`,
      title: partTitle(detail, page),
      cover: page.first_frame || track.cover,
      duration: page.duration,
      sourceRef: { ...track.sourceRef, cid: String(page.cid) },
    };
  };

  const playPage = (page: VideoPage) => {
    if (activePage?.cid === page.cid) {
      togglePlay();
      return;
    }
    const pageTrack = toPageTrack(page);
    if (pageTrack) void usePlayList.getState().play(toPlayItem(pageTrack));
  };

  const handlePlay = () => {
    if (isThisVideo) {
      togglePlay();
      return;
    }
    if (pages[0]) playPage(pages[0]);
  };

  const handleFavorite = () => {
    if (!user?.isLogin) {
      openLoginModal();
      return;
    }
    if (!track) return;
    const selection = toFavoriteSelection(track);
    if (selection) useModalStore.getState().onOpenFavSelectModal(selection);
  };

  const handleDownload = async () => {
    const target = activePage ? toPageTrack(activePage) : track;
    if (!target) return;
    const task = toMediaDownloadInfo(target, "audio");
    if (!task) return;
    await window.electron.addMediaDownloadTask(task);
    addToast({ title: "已添加音频下载任务", color: "success" });
  };

  const handleOpenSource = () => {
    if (!track) return;
    const url = getTrackSourceUrl(track);
    if (!url) return;
    const page = activePage ?? pages[0];
    window.electron.openExternal(page && page.page > 1 ? `${url}?p=${page.page}` : url);
  };

  const handleCopyBvid = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(detail.bvid);
      addToast({ title: "已复制 BV 号", color: "success" });
    } catch {
      addToast({ title: "复制失败，请手动选择", color: "danger" });
    }
  };

  const playLabel = showPause ? "暂停" : isThisVideo ? "继续播放" : "播放";

  if (!bvid) {
    return (
      <div className="stage-page">
        <StageState
          kind="empty"
          icon="music"
          title="找不到这个曲目"
          desc="链接可能不完整。"
          actions={
            <StageButton variant="lamp" onClick={() => navigate("/search")}>
              去搜索
            </StageButton>
          }
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="stage-page">
        <StageSkeleton rows={5} />
      </div>
    );
  }

  if (error || !detail || !track) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="曲目信息加载失败"
          desc="这个曲目可能已被删除或设为不可见。"
          actions={
            <>
              <StageButton variant="lamp" icon="refresh" onClick={() => setReloadKey(key => key + 1)}>
                重新加载
              </StageButton>
              {detail && (
                <StageButton icon="external" onClick={handleOpenSource}>
                  在 B 站打开
                </StageButton>
              )}
            </>
          }
        />
      </div>
    );
  }

  return (
    <div className="stage-page">
      {!user?.isLogin && (
        <StageGuestBar
          action={
            <StageButton size="sm" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        >
          未登录可以播放和下载。收藏需要先登录。
        </StageGuestBar>
      )}

      <div className="td-head">
        <div className="td-cover">
          <StageCover src={track.cover} alt={track.title} hue={coverHue} seed={coverHue % 4} />
          <button type="button" className="play" aria-label={playLabel} onClick={handlePlay} disabled={!pages.length}>
            <StageIcon name={showPause ? "pause" : "play"} size={22} />
          </button>
          {track.duration !== undefined && <span className="cover-dur num">{formatDuration(track.duration)}</span>}
        </div>
        <div>
          <h1 className="pl-title">{track.title}</h1>
          <div className="pl-meta">
            {track.creator && (
              <StageAvatar name={track.creator.name} src={track.creator.avatar} size={22} hue={coverHue} />
            )}
            {track.creator && (
              <button type="button" className="link" onClick={() => navigate(`/user/${track.creator?.id}`)}>
                {track.creator.name}
              </button>
            )}
            <span>·</span>
            <span className="num">{formatSecondsToDate(detail.pubdate)} 发布</span>
          </div>
          <div className="page-actions">
            <StageButton
              variant="lamp"
              icon={showPause ? "pause" : "play"}
              onClick={handlePlay}
              disabled={!pages.length}
            >
              {playLabel}
            </StageButton>
            <StageButton icon="heart" onClick={handleFavorite}>
              收藏
            </StageButton>
            <StageButton icon="download" onClick={() => void handleDownload()}>
              下载音频
            </StageButton>
            <StageButton icon="external" onClick={handleOpenSource}>
              在 B 站打开
            </StageButton>
            <StageButton size="sm" variant="ghost" icon="copy" onClick={() => void handleCopyBvid()}>
              复制 BV 号
            </StageButton>
          </div>
        </div>
      </div>

      <div className="stats">
        {[
          ["播放", detail.stat.view],
          ["弹幕", detail.stat.danmaku],
          ["收藏", detail.stat.favorite],
          ["评论", detail.stat.reply],
          ["点赞", detail.stat.like],
          ["投币", detail.stat.coin],
        ].map(([label, value]) => (
          <div className="stat" key={String(label)}>
            <b className="num">{num(value as number)}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {pages.length > 1 && (
        <section className="sec">
          <div className="sec-head">
            <h2 className="sec-title">分P</h2>
            <span className="sec-count num">{pages.length} 个</span>
          </div>
          <div className="parts" ref={partsRef}>
            {pages.map(page => {
              const active = activePage?.cid === page.cid;
              return (
                <button
                  key={page.cid}
                  type="button"
                  className={`part-row ${active ? "is-current" : ""}`}
                  onClick={() => playPage(page)}
                >
                  <span className="n num">{page.page}</span>
                  <span className="t">{page.part || `第 ${page.page} P`}</span>
                  <span className="d num">{formatDuration(page.duration)}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className="sec">
        <div className="sec-head">
          <h2 className="sec-title">简介</h2>
        </div>
        <p className={`td-desc ${descExpanded ? "" : "fold"}`}>{description || "该视频没有填写简介。"}</p>
        {description && (
          <button
            type="button"
            className="link"
            style={{ marginTop: 6 }}
            onClick={() => setDescExpanded(value => !value)}
          >
            {descExpanded ? "收起" : "展开全文"}
          </button>
        )}
      </section>

      <section className="sec">
        <div className="sec-head">
          <h2 className="sec-title">视频信息</h2>
        </div>
        <dl className="kv">
          <dt>分区</dt>
          <dd>{detail.tname || "—"}</dd>
          <dt>发布时间</dt>
          <dd className="num">{formatSecondsToDate(detail.pubdate) || "—"}</dd>
          <dt>时长</dt>
          <dd className="num">{formatDuration(detail.duration)}</dd>
          <dt>分P 数</dt>
          <dd className="num">{pages.length}</dd>
          <dt>分辨率</dt>
          <dd>{detail.dimension?.height ? `${detail.dimension.height}P` : "—"}</dd>
          <dt>版权</dt>
          <dd>{detail.copyright === 1 ? "未经作者授权，禁止转载" : "转载"}</dd>
          <dt>BV 号</dt>
          <dd>
            <button type="button" className="link num" onClick={() => void handleCopyBvid()}>
              {detail.bvid}
            </button>
          </dd>
        </dl>
      </section>
    </div>
  );
};

export default TrackDetail;
