import { useEffect, useState } from "react";

import { toggleMiniMode } from "@/common/utils/mini-player";
import { StageIconButton } from "@/ui/stage/primitives";

const WindowAction = () => {
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    void window.electron.isMaximized().then(setIsMaximized);
    void window.electron.isFullScreen().then(setIsFullScreen);
    const unlistenMaximize = window.electron.onWindowMaximizeChange(setIsMaximized);
    const unlistenFullScreen = window.electron.onWindowFullScreenChange(setIsFullScreen);
    return () => {
      unlistenMaximize();
      unlistenFullScreen();
    };
  }, []);

  if (isFullScreen) return null;

  return (
    <div className="window-no-drag" style={{ display: "flex", alignItems: "center" }}>
      <StageIconButton icon="mini" label="切换到迷你播放器" size={16} onClick={() => void toggleMiniMode()} />
      <StageIconButton icon="minus" label="最小化窗口" size={16} onClick={() => window.electron.minimizeWindow()} />
      <StageIconButton
        icon={isMaximized ? "collapse" : "expand"}
        label={isMaximized ? "还原窗口" : "最大化窗口"}
        size={15}
        onClick={() => window.electron.toggleMaximizeWindow()}
      />
      <StageIconButton icon="close" label="关闭窗口" size={16} onClick={() => window.electron.closeWindow()} />
    </div>
  );
};

export default WindowAction;
