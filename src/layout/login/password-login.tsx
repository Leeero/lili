import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { addToast } from "@heroui/react";
import { JSEncrypt } from "jsencrypt";

import { useGeetest } from "@/common/hooks/use-geetest";
import { getPassportLoginWebKey } from "@/service/passport-login-web-key";
import { postPassportLoginWebLoginPassword } from "@/service/passport-login-web-login-passport";
import { StageButton, StageField, StageIconButton } from "@/ui/stage/primitives";

export interface PasswordLoginProps {
  onClose: () => void;
  updateUserData: (refreshToken?: string) => Promise<void>;
}

interface PasswordLoginForm {
  username: string;
  password: string;
}

const PasswordLogin = ({ onClose, updateUserData }: PasswordLoginProps) => {
  const { verify, loading: geetestLoading } = useGeetest();
  const [isPwdVisible, setPwdVisible] = useState<boolean>(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      usernameRef.current?.focus();
    });

    return () => clearTimeout(timer);
  }, []);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<PasswordLoginForm>({
    mode: "onChange",
    defaultValues: { username: "", password: "" },
  });

  useEffect(() => {
    return () => {
      reset({ username: "", password: "" });
      setPwdVisible(false);
    };
  }, [reset]);

  const onSubmitPasswordLogin = async (values: PasswordLoginForm) => {
    try {
      const { username, password: rawPwd } = values;

      // 1. Get Public Key
      const webKey = await getPassportLoginWebKey();
      if (webKey.code !== 0 || !webKey.data?.key || !webKey.data?.hash) {
        addToast({ title: webKey.message || "获取登录公钥失败", color: "danger" });
        return;
      }

      // 2. Encrypt Password
      const encryptor = new JSEncrypt();
      encryptor.setPublicKey(webKey.data.key);
      const encrypted = encryptor.encrypt(webKey.data.hash + rawPwd);
      if (!encrypted) {
        addToast({ title: "密码加密失败，请重试", color: "danger" });
        return;
      }

      // 3. Geetest Verification
      const gtResult = await verify();
      if (!gtResult) return;

      // 4. Login
      const resp = await postPassportLoginWebLoginPassword({
        username,
        password: encrypted,
        keep: 0,
        token: gtResult.token,
        challenge: gtResult.challenge,
        validate: gtResult.validate,
        seccode: gtResult.seccode,
        source: "main_web",
      });

      if (resp.code === 0) {
        addToast({ title: "登录成功", color: "success" });
        await updateUserData(resp.data?.refresh_token);
        onClose?.();
      } else {
        addToast({ title: resp.message || "登录失败", color: "danger" });
      }
    } catch (e: any) {
      addToast({ title: e?.message || "网络异常，稍后重试", color: "danger" });
    }
  };

  return (
    <form className="login-form" onSubmit={handleSubmit(onSubmitPasswordLogin)}>
      <Controller
        control={control}
        name="username"
        rules={{ required: "请输入账号" }}
        render={({ field }) => (
          <StageField
            {...field}
            ref={e => {
              field.ref(e);
              usernameRef.current = e;
            }}
            placeholder="请输入账号"
            autoComplete="username"
            aria-label="账号"
          />
        )}
      />
      {errors.username && <span className="field-error">{errors.username.message}</span>}

      <div className="login-field-row">
        <Controller
          control={control}
          name="password"
          rules={{ required: "请输入密码" }}
          render={({ field }) => (
            <StageField
              {...field}
              ref={e => {
                field.ref(e);
                passwordRef.current = e;
              }}
              type={isPwdVisible ? "text" : "password"}
              placeholder="请输入密码"
              autoComplete="current-password"
              aria-label="密码"
            />
          )}
        />
        <StageIconButton
          icon={isPwdVisible ? "eye" : "eyeoff"}
          label={isPwdVisible ? "隐藏密码" : "显示密码"}
          onClick={() => {
            setPwdVisible(value => !value);
            setTimeout(() => {
              const input = passwordRef.current;
              input?.focus();
              const end = input?.value.length ?? 0;
              input?.setSelectionRange(end, end);
            });
          }}
        />
        <StageIconButton
          icon="info"
          label="找回密码"
          onClick={() => window.electron.openExternal("https://passport.bilibili.com/pc/passport/findPassword")}
        />
      </div>
      {errors.password && <span className="field-error">{errors.password.message}</span>}

      <StageButton variant="lamp" block type="submit" disabled={isSubmitting || geetestLoading}>
        {isSubmitting || geetestLoading ? "登录中…" : "登录"}
      </StageButton>
    </form>
  );
};

export default PasswordLogin;
