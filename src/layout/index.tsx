import { useEffect } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Outlet, useLocation } from "react-router";

import log from "electron-log/renderer";

import ConfirmModal from "@/components/confirm-modal";
import ContentFallback from "@/components/error-fallback/content";
import FavoritesSelectModal from "@/components/favorites-select-modal";
import ReleaseNoteModal from "@/components/release-note-modal";
import VideoPagesDownloadSelectModal from "@/components/video-pages-download-select-modal";
import Login from "@/layout/login";
import { StageShell } from "@/layout/stage/shell";
import { useLoginModal } from "@/store/login-modal";
import { usePlayList } from "@/store/play-list";
import { useUser } from "@/store/user";

/**
 * 全局登录弹窗宿主。
 *
 * 弹窗挂在这一层而不是账户菜单内部：门禁按钮（`/library`、`/follow`、`/history`）
 * 与账户菜单的「登录」项共用 `useLoginModal`，两边打开的是同一个弹窗。
 */
const LoginHost = () => {
  const open = useLoginModal(state => state.open);
  const setOpen = useLoginModal(state => state.setOpen);

  return <Login isOpen={open} onOpenChange={setOpen} />;
};

/**
 * 应用外层（「场灯」S2 起）。
 *
 * 1. 壳层换成 `StageShell`：左轨 + 浏览区 + 常驻舞台；三档灯光由 `stage-ui` 控制。
 *    页面内容仍沿用现有实现，S3–S5 逐屏替换。
 * 2. 托住全局弹层（收藏夹选择、确认框、发布说明、下载选择、登录）。
 * 3. 页面级错误边界按路径重置，只包住 `<Outlet />`：页面挂掉时左轨、舞台与
 *    登录仍然可用。
 *
 * `/now-playing` 由 `layout/stage/dark-route` 兼容到暗场，不再渲染独立沉浸页。
 */
const Layout = () => {
  const updateUser = useUser(state => state.updateUser);
  const initPlayer = usePlayList(state => state.init);
  const location = useLocation();

  useEffect(() => {
    updateUser();
  }, [updateUser]);

  // 播放器生命周期属于应用，而不是底栏。沉浸页会隐藏底栏，如果在 PlayBar
  // 挂载时初始化，返回普通页面就会再次读取持久化进度并覆盖当前播放位置。
  useEffect(() => {
    void initPlayer();
  }, [initPlayer]);

  return (
    <>
      <StageShell>
        {/*
          页面级错误边界：**只**包住路由内容。
          左轨 / 顶栏 / 舞台与全局弹层都在边界外 —— 页面出错时壳层必须活着。
          `resetKeys` 取 pathname：换页即复位，避免一个页面的错误钉死后续所有页面。
        */}
        <ErrorBoundary
          FallbackComponent={ContentFallback}
          resetKeys={[location.pathname]}
          onError={(error, info) => {
            log.error("[ErrorBoundary]", error, info);
          }}
        >
          <Outlet />
        </ErrorBoundary>
      </StageShell>
      <FavoritesSelectModal />
      <ConfirmModal />
      <VideoPagesDownloadSelectModal />
      <ReleaseNoteModal />
      <LoginHost />
    </>
  );
};

export default Layout;
