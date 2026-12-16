import { useState } from "react";
import { useSearchParams } from "react-router";

import { getSocialTab, type SocialTab } from "@/features/social/model";
import DynamicFeed from "@/pages/dynamic-feed";
import FollowList from "@/pages/follow-list";
import { openLoginModal } from "@/store/login-modal";
import { useUser } from "@/store/user";
import { StagePageHead, StageState } from "@/ui/stage/display";
import { StageButton, StageTabs } from "@/ui/stage/primitives";

const SOCIAL_TABS: { key: SocialTab; label: string }[] = [
  { key: "following", label: "创作者" },
  { key: "updates", label: "最新动态" },
];

const SocialPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useUser(state => state.user);
  const selectedTab = getSocialTab(searchParams.get("tab"));
  const [creatorCount, setCreatorCount] = useState<number | null>(null);
  const [expired, setExpired] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  if (!user?.isLogin) {
    return (
      <div className="stage-page">
        <StageState
          kind="guest"
          title="登录后查看关注与动态"
          desc="你关注的创作者和他们的最新投稿会出现在这里。"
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
          desc="关注列表与动态需要有效的登录状态。"
          actions={
            <>
              <StageButton variant="lamp" icon="login" onClick={openLoginModal}>
                重新登录
              </StageButton>
              <StageButton
                icon="refresh"
                onClick={() => {
                  setExpired(false);
                  setReloadKey(value => value + 1);
                }}
              >
                重新加载
              </StageButton>
            </>
          }
        />
      </div>
    );
  }

  return (
    <div className="stage-page social-stage">
      <StagePageHead
        title={selectedTab === "updates" ? "最新动态" : "我的关注"}
        sub={
          selectedTab === "updates"
            ? "关注的创作者最新发布的音乐视频"
            : `${creatorCount ?? "—"} 位创作者 · 关注与分组来自 B 站`
        }
      />
      <StageTabs
        items={SOCIAL_TABS.map(tab =>
          tab.key === "following" && creatorCount !== null ? { ...tab, label: `${tab.label} ${creatorCount}` } : tab,
        )}
        active={selectedTab}
        onChange={key => setSearchParams({ tab: key })}
        label="关注内容类型"
      />
      <div className="social-stage-body" key={reloadKey}>
        {selectedTab === "updates" ? (
          <DynamicFeed />
        ) : (
          <FollowList onTotalChange={setCreatorCount} onExpired={() => setExpired(true)} />
        )}
      </div>
    </div>
  );
};

export default SocialPage;
