import { useEffect } from "react";
import { useNavigate } from "react-router";

import { useStageUi } from "@/store/stage-ui";

/**
 * 兼容旧 `/now-playing` 地址：舞台暗场不再是一个独立页面。
 *
 * 进入时切到暗场并回到原页面（浏览区仍在下面，只是被暗场隐藏）；
 * S7 会把这条兼容路由一并删除。
 */
export const StageDarkRoute = () => {
  const navigate = useNavigate();
  const setLights = useStageUi(state => state.setLights);

  useEffect(() => {
    setLights("dark");
    navigate("/", { replace: true });
  }, [navigate, setLights]);

  return null;
};

export default StageDarkRoute;
