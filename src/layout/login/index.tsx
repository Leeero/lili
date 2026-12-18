import { useCallback, useState } from "react";

import { Tab, Tabs, addToast } from "@heroui/react";
import moment from "moment";

import { useFavoritesStore } from "@/store/favorite";
import { useToken } from "@/store/token";
import { useUser } from "@/store/user";
import { StageModal } from "@/ui/stage/overlay";
import { StageButton } from "@/ui/stage/primitives";

import CodeLogin from "./code-login";
import PasswordLogin from "./password-login";
import QrcodeLogin from "./qrcode-login";

interface Props {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

const Login = ({ isOpen, onOpenChange }: Props) => {
  const [method, setMethod] = useState<"code" | "password">("code");
  const updateUser = useUser(state => state.updateUser);
  const updateToken = useToken(state => state.updateToken);
  const updateCreatedFavorites = useFavoritesStore(state => state.updateCreatedFavorites);
  const updateCollectedFavorites = useFavoritesStore(state => state.updateCollectedFavorites);
  const updateSeasonSeries = useFavoritesStore(state => state.updateSeasonSeries);

  const onClose = () => onOpenChange(false);

  const updateUserData = useCallback(
    async (refreshToken?: string) => {
      try {
        if (refreshToken) {
          updateToken({
            tokenData: { refresh_token: refreshToken },
            nextCheckRefreshTime: moment().add(2, "days").unix(),
          });
        }
        await updateUser();
        const current = useUser.getState().user;
        if (current?.mid) {
          await Promise.allSettled([
            updateCreatedFavorites(current.mid),
            updateCollectedFavorites(current.mid),
            updateSeasonSeries(current.mid),
          ]);
        }
      } catch {
        addToast({ title: "更新用户信息失败", color: "danger" });
      }
    },
    [updateCollectedFavorites, updateCreatedFavorites, updateSeasonSeries, updateToken, updateUser],
  );

  if (!isOpen) return null;

  return (
    <StageModal
      title="登录 lili"
      desc="登录后可以同步收藏、关注与播放历史。"
      onClose={onClose}
      className="login-stage-modal"
      actions={
        <StageButton variant="ghost" onClick={onClose}>
          关闭
        </StageButton>
      }
    >
      <div className="login-stage-body">
        <QrcodeLogin onClose={onClose} updateUserData={updateUserData} />
        <div className="login-stage-divider" />
        <div className="login-stage-forms">
          <Tabs
            aria-label="登录方式"
            selectedKey={method}
            onSelectionChange={key => setMethod(key as "code" | "password")}
            variant="underlined"
          >
            <Tab key="code" title="短信登录">
              <CodeLogin onClose={onClose} updateUserData={updateUserData} />
            </Tab>
            <Tab key="password" title="密码登录">
              <PasswordLogin onClose={onClose} updateUserData={updateUserData} />
            </Tab>
          </Tabs>
        </div>
      </div>
    </StageModal>
  );
};

export default Login;
