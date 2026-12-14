import { useNavigate } from "react-router";

import { StageState } from "@/ui/stage/display";
import { StageButton } from "@/ui/stage/primitives";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="stage-page">
      <StageState
        kind="empty"
        icon="alert"
        title="这个页面不存在"
        desc="链接可能已失效，或者内容已被删除。"
        actions={
          <>
            <StageButton variant="lamp" onClick={() => navigate("/")}>
              回到发现音乐
            </StageButton>
            <StageButton onClick={() => document.querySelector<HTMLInputElement>("#stage-q")?.focus()}>
              搜索音乐
            </StageButton>
          </>
        }
      />
    </div>
  );
};

export default NotFound;
