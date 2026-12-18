import React, { useRef } from "react";

import { addToast } from "@heroui/react";

import { useSettings } from "@/store/settings";
import { StageButton } from "@/ui/stage/primitives";
import { defaultAppSettings } from "@shared/settings/app-settings";
import { StoreNameMap } from "@shared/store";

import { mergeImportedSettings } from "./import-settings";

const ImportExport = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const updateSettings = useSettings(s => s.update);
  const getSettings = useSettings(s => s.getSettings);

  const handleExport = async () => {
    try {
      const settingStore = await window.electron.getStore(StoreNameMap.AppSettings);
      const blob = new Blob([JSON.stringify(settingStore?.appSettings ?? defaultAppSettings, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lili-settings-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addToast({ title: "已导出配置", description: "JSON 文件已下载", color: "success" });
    } catch (e) {
      addToast({ title: "导出失败", description: String(e), color: "danger" });
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFileChange: React.ChangeEventHandler<HTMLInputElement> = async e => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const data: unknown = JSON.parse(text);
      const merged = mergeImportedSettings(getSettings(), data);

      updateSettings(merged);
      addToast({ title: "已导入配置", description: "设置已应用", color: "success" });
    } catch {
      addToast({ title: "导入失败", description: "文件解析错误或格式不正确", color: "danger" });
    }
  };

  return (
    <div className="flex items-center space-x-2">
      <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={handleImportFileChange} />
      <StageButton size="sm" icon="download" onClick={() => void handleExport()}>
        导出配置
      </StageButton>
      <StageButton size="sm" icon="up" onClick={handleImportClick}>
        导入配置
      </StageButton>
    </div>
  );
};

export default ImportExport;
