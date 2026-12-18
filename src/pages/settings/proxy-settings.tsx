import { useEffect, useState } from "react";
import { Controller, type Control } from "react-hook-form";

import { addToast } from "@heroui/react";

import { StageButton, StageField } from "@/ui/stage/primitives";

import { SettingsSelect } from "./settings-layout";

interface ProxySettingsProps {
  control: Control<AppSettings>;
}

const PROXY_TYPE_OPTIONS = [
  { value: "none", label: "不使用代理" },
  { value: "http", label: "HTTP 代理" },
  { value: "socks4", label: "SOCKS4 代理" },
  { value: "socks5", label: "SOCKS5 代理" },
];

const EMPTY_PROXY: ProxySettings = { type: "none", host: "", port: undefined, username: "", password: "" };

const ProxyEditor = ({ value, onApply }: { value: ProxySettings; onApply: (value: ProxySettings) => void }) => {
  const [draft, setDraft] = useState(value);
  const [touched, setTouched] = useState({ host: false, port: false });
  useEffect(() => setDraft(value), [value]);

  const patch = (next: Partial<ProxySettings>) => setDraft(current => ({ ...current, ...next }));
  const needsAddress = draft.type !== "none";
  const valid = !needsAddress || (Boolean(draft.host?.trim()) && Boolean(draft.port && draft.port <= 65535));
  const dirty = JSON.stringify(draft) !== JSON.stringify(value);
  const showPassword = draft.type === "http" || draft.type === "socks5";

  const apply = () => {
    if (!valid) {
      setTouched({ host: true, port: true });
      return;
    }
    onApply(draft);
    addToast({ title: "代理设置已应用", color: "success" });
  };

  return (
    <div className="proxy-form">
      <SettingsSelect
        label="代理类型"
        value={draft.type}
        options={PROXY_TYPE_OPTIONS}
        onChange={type => patch({ type: type as ProxyType })}
      />
      {needsAddress && (
        <>
          <div className="proxy-grid">
            <div className="proxy-field">
              <span>主机</span>
              <StageField
                placeholder="例如 127.0.0.1"
                value={draft.host ?? ""}
                aria-label="代理主机"
                onBlur={() => setTouched(current => ({ ...current, host: true }))}
                onChange={event => patch({ host: event.target.value })}
              />
              {touched.host && !draft.host?.trim() && <span className="field-error">请输入代理主机</span>}
            </div>
            <div className="proxy-field">
              <span>端口</span>
              <StageField
                placeholder="1–65535"
                inputMode="numeric"
                value={draft.port ? String(draft.port) : ""}
                aria-label="代理端口"
                onBlur={() => setTouched(current => ({ ...current, port: true }))}
                onChange={event => {
                  const port = Number(event.target.value.trim());
                  patch({ port: Number.isInteger(port) && port > 0 ? port : undefined });
                }}
              />
              {touched.port && (!draft.port || draft.port > 65535) && (
                <span className="field-error">请输入有效端口</span>
              )}
            </div>
          </div>
          <div className="proxy-grid">
            <div className="proxy-field">
              <span>用户名（可选）</span>
              <StageField
                value={draft.username ?? ""}
                aria-label="代理用户名"
                onChange={event => patch({ username: event.target.value })}
              />
            </div>
            {showPassword && (
              <div className="proxy-field">
                <span>密码（可选）</span>
                <StageField
                  type="password"
                  value={draft.password ?? ""}
                  aria-label="代理密码"
                  onChange={event => patch({ password: event.target.value })}
                />
              </div>
            )}
          </div>
        </>
      )}
      <div className="page-actions">
        <StageButton variant="ghost" disabled={!dirty} onClick={() => setDraft(value)}>
          撤销修改
        </StageButton>
        <StageButton variant="lamp" disabled={!dirty || !valid} onClick={apply}>
          应用代理设置
        </StageButton>
      </div>
    </div>
  );
};

const ProxySettings = ({ control }: ProxySettingsProps) => (
  <Controller
    control={control}
    name="proxySettings"
    render={({ field }) => <ProxyEditor value={field.value ?? EMPTY_PROXY} onApply={field.onChange} />}
  />
);

export default ProxySettings;
