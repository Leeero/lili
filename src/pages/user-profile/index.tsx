import { useRef, type CSSProperties } from "react";
import { useParams, useSearchParams } from "react-router";

import { useRequest } from "ahooks";

import { UserRelation } from "@/common/constants/relation";
import { hueFromString } from "@/features/stage/hue";
import { postRelationModify, UserRelationAction } from "@/service/relation-modify";
import { getRelationStat } from "@/service/relation-stat";
import { getXSpaceSettings } from "@/service/space-setting";
import { getSpaceWbiAccInfo } from "@/service/space-wbi-acc-info";
import { getSpaceWbiAccRelation } from "@/service/space-wbi-acc-relation";
import { openLoginModal } from "@/store/login-modal";
import { useUser } from "@/store/user";
import { StageAvatar } from "@/ui/stage/cover";
import { StageGuestBar, StageSkeleton, StageState } from "@/ui/stage/display";
import { formatCount } from "@/ui/stage/format";
import { StageButton, StageTabs, StageTag } from "@/ui/stage/primitives";
import { hslChannels } from "@/ui/stage/tint";

import DynamicList from "./dynamic-list";
import Favorites from "./favorites";
import VideoPost from "./post";
import VideoSeries from "./series";

const UserProfile = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useUser(state => state.user);
  const isSelf = String(user?.mid) === id;
  const scrollRef = useRef<HTMLDivElement>(null);

  const {
    data: userInfo,
    loading,
    error,
    refresh: retryUserInfo,
  } = useRequest(
    async () => {
      const res = await getSpaceWbiAccInfo({ mid: id as string });
      if (res.code === 0) return res.data;
      throw new Error(res.message || "获取创作者信息失败");
    },
    { ready: Boolean(id), refreshDeps: [user?.isLogin, id] },
  );

  const { data: relationWithMe, refreshAsync: refreshRelation } = useRequest(
    async () => {
      const res = await getSpaceWbiAccRelation({ mid: Number(id) });
      return res.data?.relation?.attribute;
    },
    { ready: Boolean(user?.isLogin) && Boolean(id), refreshDeps: [id] },
  );

  const { data: relationStats } = useRequest(
    async () => {
      const res = await getRelationStat({ vmid: Number(id) });
      return res.data;
    },
    { ready: Boolean(id) && relationWithMe !== UserRelation.Blocked, refreshDeps: [id] },
  );

  const { data: spacePrivacy } = useRequest(
    async () => {
      const res = await getXSpaceSettings({ mid: Number(id), web_location: "333.1387" });
      return res.data?.privacy;
    },
    { ready: Boolean(id), refreshDeps: [id] },
  );

  const tabs = [
    {
      key: "video",
      label: "音乐内容",
      content: <VideoPost />,
    },
    {
      key: "union",
      label: "播放列表",
      content: <VideoSeries />,
    },
    {
      key: "collection",
      label: "收藏",
      hidden: !isSelf && !spacePrivacy?.fav_video,
      content: <Favorites />,
    },
    {
      key: "dynamic",
      label: "动态",
      content: <DynamicList mid={Number(id)} getScrollElement={() => scrollRef.current} />,
    },
  ].filter(item => !item.hidden);

  const requestedTab = searchParams.get("tab") ?? "video";
  const activeTab = tabs.find(item => item.key === requestedTab) ?? tabs[0];

  if (loading) {
    return (
      <div className="stage-page">
        <StageSkeleton rows={6} />
      </div>
    );
  }

  if (error || !userInfo) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="创作者信息加载失败"
          desc={error?.message || "这个主页可能不存在或已被注销。"}
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void retryUserInfo()}>
              重新加载
            </StageButton>
          }
        />
      </div>
    );
  }

  if (relationWithMe === UserRelation.Blocked) {
    return (
      <div className="stage-page">
        <div className="cr-head">
          <StageAvatar name={userInfo.name} src={userInfo.face} hue={hueFromString(userInfo.name)} size={88} />
          <div>
            <h1 className="cr-name">{userInfo.name}</h1>
            <p className="cr-sign">已拉黑这位创作者，内容与页签不再显示。</p>
          </div>
        </div>
        <StageState
          kind="guest"
          icon="lock"
          title="看不到这位创作者的内容"
          desc="取消拉黑需要在 B 站客户端操作，完成后回到这里刷新。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void retryUserInfo()}>
              刷新数据
            </StageButton>
          }
        />
      </div>
    );
  }

  const hue = hueFromString(userInfo.name || String(id));
  const heroStyle = { "--hero-a": hslChannels(hue, 55, 42) } as CSSProperties;
  const isFollow = [UserRelation.Followed, UserRelation.MutualFollowed].includes(relationWithMe as UserRelation);

  const toggleFollow = async () => {
    if (!user?.isLogin) return;
    const act = isFollow
      ? UserRelationAction.Unfollow
      : relationWithMe === UserRelation.Unfollowed
        ? UserRelationAction.Follow
        : UserRelationAction.Unblock;
    const res = await postRelationModify({ fid: Number(id), act });
    if (res?.code === 0) await refreshRelation();
  };

  return (
    <div className="stage-page profile-stage" ref={scrollRef}>
      {!user?.isLogin && (
        <StageGuestBar
          action={
            <StageButton size="sm" onClick={openLoginModal}>
              登录
            </StageButton>
          }
        >
          未登录可以浏览和播放公开内容。关注、查看收藏需要登录。
        </StageGuestBar>
      )}
      <div className="cr-banner" style={heroStyle} aria-hidden="true" />
      <div className="cr-head">
        <StageAvatar name={userInfo.name} src={userInfo.face} hue={hue} size={88} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1 className="cr-name">
            <span>{userInfo.name}</span>
            {Boolean(userInfo.official?.role) && <StageTag>{userInfo.official.title || "认证"}</StageTag>}
            {Boolean(userInfo.vip?.status) && <StageTag variant="lamp">大会员</StageTag>}
            <StageTag>Lv{userInfo.level ?? 0}</StageTag>
          </h1>
          <p className="cr-sign">{userInfo.sign || "这个创作者还没有填写简介"}</p>
          <div className="cr-stats">
            <span>
              <b className="num">{relationStats?.follower !== undefined ? formatCount(relationStats.follower) : "—"}</b>{" "}
              粉丝
            </span>
            <span>
              <b className="num">
                {relationStats?.following !== undefined ? formatCount(relationStats.following) : "—"}
              </b>{" "}
              关注
            </span>
          </div>
        </div>
        {!isSelf &&
          (user?.isLogin ? (
            <StageButton
              variant={isFollow ? "ghost" : "lamp"}
              icon={isFollow ? "check" : "plus"}
              onClick={() => void toggleFollow()}
            >
              {isFollow ? "已关注" : "关注"}
            </StageButton>
          ) : (
            <StageButton variant="lamp" icon="plus" onClick={openLoginModal}>
              关注
            </StageButton>
          ))}
      </div>
      <StageTabs
        items={tabs.map(tab => ({ key: tab.key, label: tab.label }))}
        active={activeTab?.key ?? "video"}
        onChange={key => {
          const next = new URLSearchParams(searchParams);
          next.set("tab", key);
          setSearchParams(next);
        }}
        label="创作者内容类型"
      />
      <div className="profile-stage-body">{activeTab?.content}</div>
    </div>
  );
};

export default UserProfile;
