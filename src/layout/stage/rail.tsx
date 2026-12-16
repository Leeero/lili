import { useLocation, useNavigate } from "react-router";

import { addToast } from "@heroui/react";

import { postPassportLoginExit } from "@/service/passport-login-exit";
import { useFavoritesStore } from "@/store/favorite";
import { openLoginModal } from "@/store/login-modal";
import { useModalStore } from "@/store/modal";
import { usePlayList } from "@/store/play-list";
import { usePlayProgress } from "@/store/play-progress";
import { useToken } from "@/store/token";
import { useUser } from "@/store/user";
import { StageAvatar } from "@/ui/stage/cover";
import { StageIcon, type StageIconName } from "@/ui/stage/icons";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";

import { useStageMenu } from "./use-stage-menu";

interface RailItem {
  key: string;
  label: string;
  to: string;
  icon: StageIconName;
}

const NAV: (RailItem | null)[] = [
  { key: "discover", label: "发现音乐", to: "/", icon: "compass" },
  { key: "chart", label: "音乐榜单", to: "/chart", icon: "chart" },
  null,
  { key: "library", label: "我的音乐", to: "/library", icon: "library" },
  { key: "local", label: "本地音乐", to: "/local-music", icon: "folder" },
  { key: "downloads", label: "下载管理", to: "/download-list", icon: "download" },
];

const MORE: RailItem[] = [
  { key: "queue", label: "播放队列", to: "/queue", icon: "queue" },
  { key: "follow", label: "关注与动态", to: "/follow", icon: "users" },
  { key: "history", label: "B站历史", to: "/history", icon: "clock" },
];

/** 页面 → 左轨入口。搜索与创作者归「发现音乐」，播放列表归「我的音乐」。 */
const RAIL_OF: Record<string, string> = {
  "/": "discover",
  "/chart": "chart",
  "/search": "discover",
  "/user/:id": "discover",
  "/library": "library",
  "/collection/:id": "library",
  "/local-music": "local",
  "/download-list": "downloads",
  "/queue": "more",
  "/follow": "more",
  "/history": "more",
  "/settings": "settings",
};

const railOf = (pathname: string) => {
  if (pathname.startsWith("/user/")) return RAIL_OF["/user/:id"];
  if (pathname.startsWith("/collection/")) return RAIL_OF["/collection/:id"];
  return RAIL_OF[pathname] ?? "";
};

/**
 * 左轨：五个目的地 + 更多 + 设置 + 账户。
 *
 * 暗场下整条轨道隐藏（见 stage-shell.css），舞台自己的顶部控件保留出口。
 */
export const StageRail = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useUser(state => state.user);
  const clearUser = useUser(state => state.clear);
  const clearToken = useToken(state => state.clear);
  const onOpenConfirmModal = useModalStore(state => state.onOpenConfirmModal);
  const { menu, open, close } = useStageMenu();

  const current = railOf(location.pathname);
  const moreActive = current === "more";

  const go = (to: string) => {
    close();
    navigate(to);
  };

  const logout = async () => {
    const csrfToken = await window.electron.getCookie("bili_jct");
    if (!csrfToken) {
      addToast({ title: "CSRF Token 不存在", color: "danger" });
      return false;
    }
    const res = await postPassportLoginExit({ biliCSRF: csrfToken });
    if (res?.code !== 0) {
      addToast({ title: res?.message || "退出登录失败", color: "danger" });
      return false;
    }
    clearToken();
    clearUser();
    useFavoritesStore.setState({ createdFavorites: [], collectedFavorites: [] });
    usePlayList.getState().clear();
    usePlayProgress.setState({ currentTime: 0 });
    navigate("/");
    return true;
  };

  const moreItems: StageMenuEntry[] = MORE.map(item => ({
    key: item.key,
    label: item.label,
    icon: item.icon,
    onSelect: () => go(item.to),
  }));

  const accountItems: StageMenuEntry[] = user?.isLogin
    ? [
        { key: "profile", label: "个人资料", icon: "user", onSelect: () => go(`/user/${user.mid}`) },
        {
          key: "refresh",
          label: "刷新数据",
          icon: "refresh",
          onSelect: async () => {
            close();
            await useUser.getState().updateUser();
            const mid = useUser.getState().user?.mid;
            if (mid) {
              try {
                await useFavoritesStore.getState().updateCreatedFavorites(mid);
                await useFavoritesStore.getState().updateCollectedFavorites(mid);
                await useFavoritesStore.getState().updateSeasonSeries(mid);
              } catch {
                addToast({ title: "登录状态可能已失效，请重新登录", color: "warning" });
                return;
              }
            }
            addToast({ title: "数据已刷新", color: "success" });
          },
        },
        {
          key: "feedback",
          label: "问题反馈",
          icon: "external",
          onSelect: () => {
            close();
            window.electron.openExternal("https://github.com/Leeero/lili/issues");
          },
        },
        { type: "separator" },
        {
          key: "logout",
          label: "退出登录",
          icon: "logout",
          danger: true,
          onSelect: () => {
            close();
            onOpenConfirmModal({
              title: "确认退出登录？",
              type: "danger",
              onConfirm: logout,
            });
          },
        },
      ]
    : [
        {
          key: "login",
          label: "登录",
          icon: "login",
          onSelect: () => {
            close();
            openLoginModal();
          },
        },
      ];

  return (
    <nav className="rail" aria-label="主导航">
      <div className="rail-traffic" aria-hidden="true" />
      {NAV.map((item, index) =>
        item ? (
          <button
            key={item.key}
            type="button"
            className="rail-btn"
            aria-current={current === item.key ? "page" : undefined}
            title={item.label}
            onClick={() => go(item.to)}
          >
            <StageIcon name={item.icon} />
            <span>{item.label}</span>
          </button>
        ) : (
          <span className="rail-sep" key={`sep-${index}`} />
        ),
      )}
      <span className="rail-sep" />
      <button
        type="button"
        className="rail-btn"
        aria-pressed={moreActive}
        title="更多：播放队列、关注与动态、B站历史"
        onClick={event => open("more", event)}
      >
        <StageIcon name="more" />
        <span>更多</span>
      </button>
      <span className="sp" />
      <button
        type="button"
        className="rail-btn"
        aria-current={current === "settings" ? "page" : undefined}
        title="设置"
        onClick={() => go("/settings")}
      >
        <StageIcon name="settings" />
        <span>设置</span>
      </button>
      <button
        type="button"
        className="rail-account"
        aria-label={user?.isLogin ? "账户菜单" : "登录"}
        title={user?.isLogin ? user.uname : "未登录"}
        onClick={event => open("account", event)}
      >
        {user?.isLogin ? (
          <StageAvatar name={user.uname} src={user.face} hue={(user.mid * 37) % 360 || 210} size={32} />
        ) : (
          <span className="rail-login">
            <StageIcon name="login" size={18} />
          </span>
        )}
      </button>
      {menu?.kind === "more" && (
        <StageMenu items={moreItems} label="更多" style={{ position: "fixed", left: menu.x, top: menu.y }} />
      )}
      {menu?.kind === "account" && (
        <StageMenu
          items={accountItems}
          label={user?.isLogin ? user.uname : "未登录"}
          style={{ position: "fixed", left: menu.x, top: Math.max(8, menu.y - 120) }}
        />
      )}
    </nav>
  );
};
