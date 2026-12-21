import { useEffect, useState } from "react";

import { filesize } from "filesize";
import { useShallow } from "zustand/react/shallow";

import { useAppUpdateStore } from "@/store/app-update";
import { useModalStore } from "@/store/modal";
import { StageModal } from "@/ui/stage/overlay";
import { StageButton } from "@/ui/stage/primitives";

import Typography from "../typography";

const ReleaseNoteModal = () => {
  const { open, onOpenChange } = useModalStore(
    useShallow(state => ({
      open: state.isReleaseNoteModalOpen,
      onOpenChange: state.onReleaseNoteModalOpenChange,
    })),
  );
  const releaseNotes = useAppUpdateStore(state => state.releaseNotes);
  const [status, setStatus] = useState<DownloadAppUpdateStatus>();
  const [progress, setProgress] = useState<DownloadAppProgressInfo>();
  const [info, setInfo] = useState<DownloadInfo>();
  const [error, setError] = useState<string>();

  const startDownload = async () => {
    setStatus("downloading");
    try {
      await window.electron.downloadAppUpdate();
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const install = async () => {
    if (!window.electron.isSupportAutoUpdate()) {
      window.electron.showFileInFolder(info?.filePath ?? "");
      return;
    }

    try {
      const result = await window.electron.quitAndInstall();
      if (!result.ok) {
        setStatus("error");
        setError(result.error ?? "安装失败");
      }
    } catch (reason) {
      setStatus("error");
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  useEffect(() => {
    return window.electron.onDownloadAppProgress(next => {
      setStatus(next.status);
      if (next.status === "downloading") setProgress(next.processInfo);
      if (next.status === "downloaded") setInfo(next.downloadInfo);
      if (next.status === "error") setError(next.error);
    });
  }, []);

  if (!open) return null;

  const downloaded = status === "downloaded";
  const downloading = status === "downloading";

  return (
    <StageModal
      title="lili 有新版本"
      desc="下载更新后，重启 lili 完成安装。"
      onClose={() => onOpenChange(false)}
      actions={
        <>
          <StageButton variant="ghost" onClick={() => onOpenChange(false)}>
            稍后
          </StageButton>
          {downloaded ? (
            <StageButton variant="lamp" onClick={() => void install()}>
              {window.electron.isSupportAutoUpdate() ? "退出并安装更新" : "打开安装包文件夹"}
            </StageButton>
          ) : (
            <StageButton variant="lamp" icon="download" disabled={downloading} onClick={() => void startDownload()}>
              {downloading ? `正在下载 ${progress?.percent?.toFixed(0) ?? 0}%` : "下载更新"}
            </StageButton>
          )}
        </>
      }
    >
      <div className="release-stage">
        {releaseNotes?.trim() ? <Typography content={releaseNotes} /> : <p className="lyric-note">暂无更新日志</p>}
        {downloading && (
          <div className="update-prog">
            <div className="bar">
              <i style={{ width: `${progress?.percent ?? 0}%` }} />
            </div>
            <span className="num">{progress?.percent?.toFixed(0) ?? 0}%</span>
          </div>
        )}
        {downloading && progress && (
          <p className="sec-count">
            {filesize(progress.transferred || 0)} / {filesize(progress.total || 0)} ·{" "}
            {filesize(progress.bytesPerSecond || 0)}/s
          </p>
        )}
        {downloaded && <p className="sec-count">安装包已下载完成，可以退出并安装。</p>}
        {status === "error" && <p className="set-note">{error || "下载失败"}</p>}
      </div>
    </StageModal>
  );
};

export default ReleaseNoteModal;
