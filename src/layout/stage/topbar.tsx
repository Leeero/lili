import { useLocation, useNavigate } from "react-router";

import WindowAction from "@/components/window-action";
import { useAppUpdateStore } from "@/store/app-update";
import { useModalStore } from "@/store/modal";
import { StageIcon } from "@/ui/stage/icons";

import { StageSearch } from "./search";

const platform = typeof window === "undefined" ? "darwin" : window.electron.getPlatform();

/**
 * 舞台顶栏：返回 / 搜索 / 更新提示。账户在左轨底部，不在这里重复。
 *
 * 整条顶栏是窗口拖拽区；搜索与按钮单独声明 `window-no-drag`。
 */
export const StageTopbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const updateAvailable = useAppUpdateStore(state => state.isUpdateAvailable);
  const openReleaseNote = useModalStore(state => state.onOpenReleaseNoteModal);
  const canBack = Number(window.history.state?.idx ?? 0) > 0;

  return (
    <header className="topbar window-drag" data-route={location.pathname}>
      <button
        type="button"
        className="nav-btn window-no-drag"
        aria-label="后退"
        disabled={!canBack}
        onClick={() => navigate(-1)}
      >
        <StageIcon name="back" size={18} />
      </button>
      <StageSearch />
      <span className="sp" />
      {updateAvailable && (
        <button type="button" className="chip window-no-drag" title="查看更新内容" onClick={openReleaseNote}>
          <StageIcon name="up" size={15} />
          <span>有新版本</span>
        </button>
      )}
      {location.pathname === "/" && <span className="tag tag-solid">B站音乐</span>}
      {["linux", "windows"].includes(platform) && <WindowAction />}
    </header>
  );
};
