import { useState } from "react";
import { useNavigate } from "react-router";

import { RiArrowLeftSLine } from "@remixicon/react";
import clx from "classnames";

import WindowAction from "@/components/window-action";

import AppUpdateNotify from "./app-update";
import ProfileMenu from "./profile-menu";
import SearchField from "./search-field";

const platform = window.electron.getPlatform();

interface TopBarProps {
  /** 路由级的弱化说明（`route-shell.ts` 的 `TOPBAR_NOTE_BY_ROUTE`）。 */
  note?: string;
}

/**
 * 4188 顶栏：返回、居中全局搜索、账户入口与窗口操作。
 *
 * 顶栏**不渲染一级导航**（由侧栏承接）；搜索框右侧是更新提示、账户入口与
 * 窗口操作。此前这里收过 `segments` / `activeSegmentKey` 却只把它们写成
 * `data-*` 属性（没有任何消费者），与侧栏的导航表并存成双份事实源，已移除。
 */
const TopBar = ({ note }: TopBarProps) => {
  const navigate = useNavigate();
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const noDrag = isSearchFocused;

  return (
    <div className={clx("shell4188-topbar-inner", noDrag ? "window-no-drag" : "window-drag")} data-note={note}>
      <div className="shell4188-history window-no-drag">
        <button type="button" aria-label="返回上一页" onClick={() => navigate(-1)}>
          <RiArrowLeftSLine size={23} />
        </button>
      </div>
      <SearchField onFocusChange={setIsSearchFocused} className="shell4188-search window-no-drag" />
      <div className="shell4188-topbar-actions window-no-drag">
        <AppUpdateNotify />
        <ProfileMenu />
        {["linux", "windows"].includes(platform) && <WindowAction />}
      </div>
    </div>
  );
};

export default TopBar;
