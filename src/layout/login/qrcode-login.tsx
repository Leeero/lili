import { addToast } from "@heroui/react";
import { useRequest } from "ahooks";
import { QRCodeCanvas } from "qrcode.react";

import { getPassportLoginWebQrcodeGenerate } from "@/service/passport-login-web-qrcode-generate";
import { getPassportLoginWebQrcodePoll } from "@/service/passport-login-web-qrcode-poll";
import { StageIconButton } from "@/ui/stage/primitives";

type QrcodeLoginProps = {
  onClose: () => void;
  updateUserData: (refreshToken?: string) => Promise<void>;
};

const QrcodeLogin = ({ onClose, updateUserData }: QrcodeLoginProps) => {
  const {
    loading: genLoading,
    data: qrcodeData,
    refreshAsync: refreshCode,
  } = useRequest(async () => {
    const data = await getPassportLoginWebQrcodeGenerate();
    return data?.data;
  });

  const { data: pollData, cancel: cancelPoll } = useRequest(
    async () => {
      const res = await getPassportLoginWebQrcodePoll({ qrcode_key: qrcodeData?.qrcode_key as string });
      return res?.data;
    },
    {
      ready: Boolean(qrcodeData?.qrcode_key),
      refreshDeps: [qrcodeData?.qrcode_key],
      pollingInterval: 2000,
      pollingWhenHidden: false,
      onSuccess: async data => {
        if (data?.code === 0) {
          await updateUserData(data.refresh_token);
          addToast({ title: "登录成功", color: "success" });
          onClose();
          cancelPoll();
        }
        if (data?.code === 86038) cancelPoll();
      },
    },
  );

  const overtime = pollData?.code === 86038;
  const pending = pollData?.code === 86090 || pollData?.code === 0;

  return (
    <div className="qr-login">
      <div className="qr-login-title">扫码登录</div>
      <div className="qr-box">
        {genLoading || !qrcodeData?.url ? (
          <span className="sk qr-skeleton" />
        ) : (
          <QRCodeCanvas value={qrcodeData.url} size={144} className="rounded-md" />
        )}
        {overtime && (
          <div className="qr-overlay">
            <StageIconButton icon="refresh" label="刷新二维码" onClick={() => void refreshCode()} />
            <p>二维码已失效，请刷新</p>
          </div>
        )}
      </div>
      <p className={`qr-note ${pending ? "is-pending" : ""}`}>
        {pending ? "二维码已扫码未确认" : "请使用 bilibili 手机客户端扫码登录"}
      </p>
    </div>
  );
};

export default QrcodeLogin;
