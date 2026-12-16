import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { addToast } from "@heroui/react";

import type { Track } from "@/domain/track";

import { adaptSearchVideoToTrack } from "@/adapters/track/search";
import { formatUrlProtocol } from "@/common/utils/url";
import { executePlaylistBulkAction } from "@/features/playlist/bulk-actions";
import { StageTrackList, type StageTrackViewMode } from "@/features/stage/track-list";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { postRelationModify, UserRelationAction } from "@/service/relation-modify";
import { getRelationRelations } from "@/service/relation-relations";
import {
  getWebInterfaceWbiSearchType,
  type SearchUserItem,
  type SearchVideoItem,
} from "@/service/web-interface-search-type";
import { openLoginModal } from "@/store/login-modal";
import { useSearchHistory } from "@/store/search-history";
import { useUser } from "@/store/user";
import { StageAvatar } from "@/ui/stage/cover";
import { StageGuestBar, StagePageHead, StageSkeleton, StageState } from "@/ui/stage/display";
import { formatCount } from "@/ui/stage/format";
import { StageIcon } from "@/ui/stage/icons";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageChip, StageSegmented, StageTag, StageTabs } from "@/ui/stage/primitives";

import type { SortOrder } from "./search-sort";

type Tab = "all" | "video" | "user";

const SORT_OPTIONS: { value: SortOrder; label: string }[] = [
  { value: "totalrank", label: "综合排序" },
  { value: "click", label: "最多播放" },
  { value: "pubdate", label: "最新发布" },
  { value: "dm", label: "最多弹幕" },
  { value: "stow", label: "最多收藏" },
];

const VIEW_ITEMS = [
  { key: "list", label: <StageIcon name="list" title="列表" />, ariaLabel: "列表" },
  { key: "grid", label: <StageIcon name="grid" title="网格" />, ariaLabel: "网格" },
  { key: "compact", label: <StageIcon name="rows" title="紧凑" />, ariaLabel: "紧凑" },
];

interface UserResult extends SearchUserItem {
  is_followed?: boolean;
}

const CreatorCard = ({
  user,
  followed,
  onOpen,
  onFollow,
}: {
  user: UserResult;
  followed: boolean;
  onOpen: () => void;
  onFollow: () => void;
}) => (
  <div className="creator-card">
    <StageAvatar
      name={user.uname || "创作者"}
      src={user.upic ? formatUrlProtocol(user.upic) : undefined}
      hue={(user.mid * 37) % 360}
      size={44}
    />
    <div style={{ minWidth: 0 }}>
      <div className="n">
        <button type="button" className="link" onClick={onOpen}>
          {user.uname || "未知创作者"}
        </button>
        {user.official_verify?.type !== undefined && user.official_verify.type >= 0 && (
          <StageTag>{user.official_verify.desc || "认证"}</StageTag>
        )}
      </div>
      <div className="s">
        {typeof user.fans === "number" ? `${formatCount(user.fans)} 粉丝` : "B 站创作者"}
        {user.level !== undefined ? ` · Lv${user.level}` : ""}
      </div>
    </div>
    <div className="acts">
      <StageButton size="sm" variant={followed ? "ghost" : "default"} onClick={onFollow}>
        {followed ? "已关注" : "关注"}
      </StageButton>
    </div>
  </div>
);

const SearchPage = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const keyword = useSearchHistory(state => state.keyword);
  const user = useUser(state => state.user);
  const tab = (params.get("type") as Tab) || "all";
  const order = (params.get("order") as SortOrder) || "totalrank";
  const musicOnly = params.get("music") !== "0";
  const [view, setView] = useState<StageTrackViewMode>(params.get("mode") === "grid" ? "grid" : "list");
  const [videos, setVideos] = useState<Track[]>([]);
  const [videoTotal, setVideoTotal] = useState<number | null>(null);
  const [videoPage, setVideoPage] = useState(1);
  const [users, setUsers] = useState<UserResult[]>([]);
  const [userTotal, setUserTotal] = useState<number | null>(null);
  const [userPage, setUserPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [followed, setFollowed] = useState<Record<number, boolean>>({});
  const seq = useRef(0);
  const { menu, open, close } = useStageMenu();

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const fetchVideos = useCallback(
    async (page: number) => {
      const res = await getWebInterfaceWbiSearchType<SearchVideoItem>({
        search_type: "video",
        keyword,
        page,
        page_size: 24,
        order,
        ...(musicOnly && { tids: 3 }),
      });
      return {
        items: (res?.data?.result ?? []).map(adaptSearchVideoToTrack),
        total: res?.data?.numResults ?? 0,
      };
    },
    [keyword, musicOnly, order],
  );

  const fetchUsers = useCallback(
    async (page: number) => {
      const res = await getWebInterfaceWbiSearchType<SearchUserItem>({
        search_type: "bili_user",
        keyword,
        page,
        page_size: 20,
        order: 0,
        order_sort: 0,
      });
      const items = res?.data?.result ?? [];
      let withRelation: UserResult[] = items.map(item => ({ ...item, is_followed: false }));
      if (items.length && user?.isLogin) {
        try {
          const relation = await getRelationRelations({ fids: items.map(item => item.mid).join(",") });
          if (relation.code === 0 && relation.data) {
            withRelation = items.map(item => ({
              ...item,
              is_followed: relation.data[item.mid]?.attribute === 2 || relation.data[item.mid]?.attribute === 6,
            }));
          }
        } catch {
          /* 关注状态拿不到时按未关注展示。 */
        }
      }
      return { items: withRelation, total: res?.data?.numResults ?? 0 };
    },
    [keyword, user?.isLogin],
  );

  const loadAll = useCallback(async () => {
    if (!keyword) return;
    const requestId = ++seq.current;
    setLoading(true);
    setError(false);
    try {
      const [videoResult, userResult] = await Promise.all([fetchVideos(1), fetchUsers(1)]);
      if (requestId !== seq.current) return;
      setVideos(videoResult.items);
      setVideoTotal(videoResult.total);
      setVideoPage(1);
      setUsers(userResult.items);
      setUserTotal(userResult.total);
      setUserPage(1);
      setFollowed(Object.fromEntries(userResult.items.map(item => [item.mid, Boolean(item.is_followed)])));
    } catch {
      if (requestId === seq.current) setError(true);
    } finally {
      if (requestId === seq.current) setLoading(false);
    }
  }, [fetchUsers, fetchVideos, keyword]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadMore = async (kind: "video" | "user") => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      if (kind === "video") {
        const next = await fetchVideos(videoPage + 1);
        setVideos(previous => [...previous, ...next.items]);
        setVideoPage(page => page + 1);
      } else {
        const next = await fetchUsers(userPage + 1);
        setUsers(previous => [...previous, ...next.items]);
        setUserPage(page => page + 1);
        setFollowed(previous => ({
          ...previous,
          ...Object.fromEntries(next.items.map(item => [item.mid, Boolean(item.is_followed)])),
        }));
      }
    } catch {
      addToast({ title: "加载更多失败", color: "danger" });
    } finally {
      setLoadingMore(false);
    }
  };

  const toggleFollow = async (creator: UserResult) => {
    if (!user?.isLogin) {
      openLoginModal();
      return;
    }
    const isFollowed = followed[creator.mid] ?? false;
    const res = await postRelationModify({
      fid: creator.mid,
      act: isFollowed ? UserRelationAction.Unfollow : UserRelationAction.Follow,
      re_src: 11,
    });
    if (res.code === 0) {
      setFollowed(previous => ({ ...previous, [creator.mid]: !isFollowed }));
      addToast({ title: isFollowed ? "已取消关注" : "已关注", color: "success" });
    } else {
      addToast({ title: res.message || "操作失败", color: "danger" });
    }
  };

  const sortItems: StageMenuEntry[] = SORT_OPTIONS.map(option => ({
    key: option.value,
    label: option.label,
    checked: option.value === order,
    onSelect: () => {
      setParam("order", option.value === "totalrank" ? null : option.value);
      close();
    },
  }));

  const localSearch = () => navigate(`/local-music?key=${encodeURIComponent(keyword)}`);

  if (!keyword) {
    return (
      <div className="stage-page">
        <StageState
          kind="empty"
          icon="search"
          title="搜索音乐视频或创作者"
          desc="输入歌名、创作者或一段旋律的关键词。也可以在顶栏搜索框里直接输入。"
          actions={
            <StageButton
              variant="lamp"
              onClick={() => {
                useSearchHistory.getState().add("夏夜的风");
              }}
            >
              试试「夏夜的风」
            </StageButton>
          }
        />
      </div>
    );
  }

  const head = (
    <StagePageHead
      title={`「${keyword}」`}
      sub={`找到 ${videoTotal ?? "—"} 个音乐视频、${userTotal ?? "—"} 位创作者 · 搜索范围是 B 站视频与用户，不是歌曲曲库`}
      actions={
        <StageButton icon="disc" onClick={localSearch}>
          在本地音乐中搜索
        </StageButton>
      }
    />
  );

  const tabs = (
    <StageTabs
      items={[
        { key: "all", label: "综合" },
        { key: "video", label: "音乐视频", count: videoTotal ?? undefined },
        { key: "user", label: "创作者", count: userTotal ?? undefined },
      ]}
      active={tab}
      onChange={key => setParam("type", key === "all" ? null : key)}
      label="搜索结果类型"
    />
  );

  const tools = (
    <div className="page-tools">
      <StageSelect
        onClick={event => open("sort", event)}
        label={SORT_OPTIONS.find(option => option.value === order)?.label ?? "综合排序"}
      />
      <StageChip label="仅音乐分区" active={musicOnly} onClick={() => setParam("music", null)} />
      <StageChip label="全部分区" active={!musicOnly} onClick={() => setParam("music", "0")} />
      <span className="sp" />
      <StageButton
        size="sm"
        icon="play"
        disabled={!videos.length}
        onClick={() => void executePlaylistBulkAction("play-all", videos)}
      >
        播放全部 {videos.length} 首
      </StageButton>
      <StageSegmented
        items={VIEW_ITEMS}
        active={view}
        onChange={key => {
          setView(key as StageTrackViewMode);
          setParam("mode", key);
        }}
        label="显示样式"
      />
    </div>
  );

  const creatorGrid = (list: UserResult[]) => (
    <div className="creator-grid">
      {list.map(creator => (
        <CreatorCard
          key={creator.mid}
          user={creator}
          followed={followed[creator.mid] ?? false}
          onOpen={() => navigate(`/user/${creator.mid}`)}
          onFollow={() => void toggleFollow(creator)}
        />
      ))}
    </div>
  );

  const videoBlock = (list: Track[], preview = false) => (
    <StageTrackList
      tracks={preview ? list.slice(0, 6) : list}
      view={view}
      emptyText="没有找到音乐视频。换个关键词，或者扩大到全部分区再搜一次。"
    />
  );

  return (
    <div className="stage-page">
      {head}
      {tabs}
      {!user?.isLogin && (
        <StageGuestBar
          action={
            <StageButton size="sm" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        >
          未登录可以搜索和播放。关注创作者、收藏曲目需要先登录。
        </StageGuestBar>
      )}
      {loading ? (
        <StageSkeleton rows={8} />
      ) : error ? (
        <StageState
          kind="error"
          title="搜索失败"
          desc="搜索服务暂时没有响应。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void loadAll()}>
              重新加载
            </StageButton>
          }
        />
      ) : tab === "user" ? (
        <>
          {users.length ? (
            creatorGrid(users)
          ) : (
            <StageState kind="empty" icon="users" title="没有找到相关创作者" desc="换一个关键词试试。" />
          )}
          {users.length < (userTotal ?? 0) && (
            <div className="load-more">
              <StageButton disabled={loadingMore} onClick={() => void loadMore("user")}>
                加载更多
              </StageButton>
            </div>
          )}
        </>
      ) : tab === "video" ? (
        <>
          {tools}
          {videoBlock(videos)}
          {videos.length < (videoTotal ?? 0) && (
            <div className="load-more">
              <StageButton disabled={loadingMore} onClick={() => void loadMore("video")}>
                加载更多
              </StageButton>
            </div>
          )}
        </>
      ) : (
        <>
          <section className="sec">
            <div className="sec-head">
              <h2 className="sec-title">创作者</h2>
              <span className="sec-count num">{userTotal ?? 0}</span>
              <div className="sec-actions">
                <StageButton size="sm" variant="ghost" onClick={() => setParam("type", "user")}>
                  查看全部
                </StageButton>
              </div>
            </div>
            {users.length ? creatorGrid(users.slice(0, 4)) : <div className="lyric-note">没有找到相关创作者。</div>}
          </section>
          <section className="sec">
            <div className="sec-head">
              <h2 className="sec-title">音乐视频</h2>
              <span className="sec-count num">{videoTotal ?? 0}</span>
              <div className="sec-actions">
                <StageButton size="sm" variant="ghost" onClick={() => setParam("type", "video")}>
                  查看全部
                </StageButton>
              </div>
            </div>
            {tools}
            {videoBlock(videos, true)}
          </section>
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

export default SearchPage;
