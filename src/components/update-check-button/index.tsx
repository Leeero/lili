import { useState } from "react";

import { addToast } from "@heroui/react";

import { useAppUpdateStore } from "@/store/app-update";
import { useModalStore } from "@/store/modal";
import { StageButton } from "@/ui/stage/primitives";

const UpdateCheckButton = () => {
  const isUpdateAvailable = useAppUpdateStore(state => state.isUpdateAvailable);
  const openReleaseNote = useModalStore(state => state.onOpenReleaseNoteModal);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    if (isUpdateAvailable) {
      openReleaseNote();
      return;
    }
    setChecking(true);
    try {
      const res = await window.electron.checkAppUpdate();
      if (res?.error) addToast({ title: "检查更新失败", description: res.error, color: "danger" });
      else if (res?.isUpdateAvailable) openReleaseNote();
      else addToast({ title: "当前版本为最新版本", color: "success" });
    } finally {
      setChecking(false);
    }
  };

  return (
    <StageButton icon="refresh" disabled={checking} onClick={() => void check()}>
      {checking ? "检查中…" : isUpdateAvailable ? "查看更新内容" : "检查更新"}
    </StageButton>
  );
};

export default UpdateCheckButton;
