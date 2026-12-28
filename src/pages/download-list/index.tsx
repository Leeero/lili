import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { filesize } from "filesize";

import { formatMillisecond } from "@/common/utils/time";
import { openBiliVideoLink } from "@/common/utils/url";
import { createDownloadTaskViews, getDownloadTaskCapabilities, type DownloadFilter } from "@/features/downloads/model";
import { useModalStore } from "@/store/modal";
import { useSettings } from "@/store/settings";
import { StageCover } from "@/ui/stage/cover";
import { StagePageHead, StageSkeleton, StageState } from "@/ui/stage/display";
import { StageIconButton, StageButton, StageTabs, StageTag } from "@/ui/stage/primitives";

const STATUS_LABEL: Record<MediaDownloadStatus, string> = {
  waiting: "等待中",
  downloading: "下载中",
  downloadPaused: "下载暂停",
  merging: "合并分块中",
  mergePaused: "合并已暂停",
  converting: "转换中",
  convertPaused: "转换已暂停",
  completed: "已完成",
  failed: "失败",
};

/** 统一成 0..1：Electron 侧上报的是百分比整数（0–100），老数据也可能是小数。 */
const normalizeProgress = (value?: number) => {
  const raw = value ?? 0;
  return Math.min(1, Math.max(0, raw > 1 ? raw / 100 : raw));
};

const getProgress = (task: MediaDownloadTask) => {
  if (task.status === "completed") return 1;
  if (task.status === "merging" || task.status === "mergePaused") return normalizeProgress(task.mergeProgress);
  if (task.status === "converting" || task.status === "convertPaused") return normalizeProgress(task.convertProgress);
  if (task.status === "waiting") return 0;
  return normalizeProgress(task.downloadProgress);
};

const statusClass = (status: MediaDownloadStatus) =>
  status === "completed" ? "ok" : status === "failed" ? "bad" : status === "downloading" ? "run" : "";

const qualityOf = (task: MediaDownloadTask) => {
  if (task.outputFileType === "video") return task.videoResolution || "视频";
  if (task.audioCodecs === "flac") return "无损";
  if (task.audioCodecs?.includes("ec-3")) return "杜比";
  return "自动";
};

const DownloadList = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const downloadPath = useSettings(state => state.downloadPath);
  const [tasks, setTasks] = useState<MediaDownloadTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const filter = (params.get("type") ?? "all") as DownloadFilter;

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setTasks(await window.electron.getMediaDownloadTaskList());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return window.electron.syncMediaDownloadTaskList(payload => {
      if (payload?.type === "full") setTasks(payload.data);
      if (payload?.type === "update") {
        // 增量更新只带状态/进度等运行时字段，必须合并进已有任务；
        // 整条替换会丢掉 title、outputFileType 等静态字段，页面随即读 title 崩溃。
        setTasks(previous =>
          previous.map(task => {
            const update = payload.data.find(item => item.id === task.id);
            return update ? { ...task, ...update } : task;
          }),
        );
      }
    });
  }, [load]);

  const views = useMemo(() => createDownloadTaskViews(tasks, filter), [filter, tasks]);

  const runTaskAction = useCallback(
    async (id: string, action: string) => {
      const task = tasks.find(item => item.id === id);
      if (!task) return;
      const capability = getDownloadTaskCapabilities(task);
      if (action === "open" && capability.canOpen && task.savePath)
        await window.electron.showFileInFolder(task.savePath);
      if (action === "pause" && capability.canPause) await window.electron.pauseMediaDownloadTask(id);
      if (action === "resume" && capability.canResume) await window.electron.resumeMediaDownloadTask(id);
      if (action === "retry" && capability.canRetry) await window.electron.retryMediaDownloadTask(id);
      if (action !== "delete" || !capability.canDelete) return;
      if (!capability.confirmBeforeDelete) {
        await window.electron.cancelMediaDownloadTask(id);
        return;
      }
      useModalStore.getState().onOpenConfirmModal({
        title: "确认删除当前任务？",
        description: "当前任务尚未完成，删除后无法恢复",
        confirmText: "删除",
        type: "danger",
        onConfirm: async () => {
          await window.electron.cancelMediaDownloadTask(id);
          return true;
        },
      });
    },
    [tasks],
  );

  const confirmClear = () => {
    useModalStore.getState().onOpenConfirmModal({
      title: "确认清空全部下载记录？",
      description: "进行中的任务也会被移除，该操作无法撤销",
      confirmText: "清空",
      type: "danger",
      onConfirm: async () => {
        await window.electron.clearMediaDownloadTaskList();
        return true;
      },
    });
  };

  if (loading)
    return (
      <div className="stage-page">
        <StageSkeleton rows={6} />
      </div>
    );
  if (failed) {
    return (
      <div className="stage-page">
        <StageState
          kind="error"
          title="下载任务读取失败"
          desc="任务列表暂时无法读取，已在进行的下载不受影响。"
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void load()}>
              重新加载
            </StageButton>
          }
        />
      </div>
    );
  }

  const tabItems = [
    { key: "all", label: "全部", count: tasks.length },
    { key: "audio", label: "音频", count: tasks.filter(task => task.outputFileType === "audio").length },
    { key: "video", label: "视频", count: tasks.filter(task => task.outputFileType === "video").length },
  ];

  return (
    <div className="stage-page">
      <StagePageHead
        title="下载管理"
        sub={`共 ${tasks.length} 个任务${downloadPath ? ` · 下载目录 ${downloadPath}` : ""}`}
        actions={
          <>
            <StageButton icon="folder" onClick={() => void window.electron.openDirectory(downloadPath)}>
              打开下载目录
            </StageButton>
            <StageButton
              icon="pause"
              disabled={!tasks.some(task => task.status === "downloading")}
              onClick={() => {
                void Promise.all(
                  tasks
                    .filter(task => task.status === "downloading")
                    .map(task => window.electron.pauseMediaDownloadTask(task.id)),
                );
              }}
            >
              暂停全部
            </StageButton>
            <StageButton
              icon="refresh"
              disabled={!tasks.some(task => task.status === "failed")}
              onClick={() => {
                void Promise.all(
                  tasks
                    .filter(task => task.status === "failed")
                    .map(task => window.electron.retryMediaDownloadTask(task.id)),
                );
              }}
            >
              重试全部失败
            </StageButton>
            <span className="sp" />
            <StageButton
              size="sm"
              variant="ghost"
              disabled={!tasks.some(task => task.status === "completed")}
              onClick={() => {
                void Promise.all(
                  tasks
                    .filter(task => task.status === "completed")
                    .map(task => window.electron.cancelMediaDownloadTask(task.id)),
                );
              }}
            >
              清空已完成
            </StageButton>
            <StageButton size="sm" variant="danger" icon="trash" disabled={!tasks.length} onClick={confirmClear}>
              清空记录
            </StageButton>
          </>
        }
      />
      <StageTabs
        items={tabItems}
        active={filter}
        onChange={key => {
          const next = new URLSearchParams(params);
          if (key === "all") next.delete("type");
          else next.set("type", key);
          setParams(next, { replace: true });
        }}
        label="下载类型"
      />

      {!views.length ? (
        <StageState
          kind="empty"
          icon="download"
          title={filter === "all" ? "还没有下载任务" : `没有${filter === "audio" ? "音频" : "视频"}任务`}
          desc="从曲目菜单选「下载音频」，或到播放列表批量下载。"
          actions={
            filter === "all" ? (
              <StageButton variant="lamp" onClick={() => navigate("/")}>
                去发现音乐
              </StageButton>
            ) : (
              <StageButton variant="lamp" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                查看全部
              </StageButton>
            )
          }
        />
      ) : (
        <div>
          {views.map(({ source }) => {
            const progress = getProgress(source);
            const capability = getDownloadTaskCapabilities(source);
            const cls = statusClass(source.status);
            return (
              <div
                className="dl-row"
                key={source.id}
                data-id={source.id}
                onClick={() =>
                  openBiliVideoLink({ type: source.sid ? "audio" : "mv", bvid: source.bvid, sid: source.sid })
                }
              >
                <StageCover src={source.cover} alt={source.title} hue={(source.title.length * 37) % 360} />
                <div style={{ minWidth: 0 }}>
                  <div className="row-title">
                    <span className="t">{source.title}</span>
                    <StageTag>{source.outputFileType === "audio" ? "音频" : "视频"}</StageTag>
                    <StageTag variant={qualityOf(source) === "无损" ? "lamp" : "default"}>{qualityOf(source)}</StageTag>
                  </div>
                  <div className="row-sub">
                    {source.audioCodecs?.toUpperCase() || (source.outputFileType === "video" ? "MP4" : "音频")}
                    {source.createdTime ? ` · ${formatMillisecond(source.createdTime)}` : ""}
                  </div>
                </div>
                <div className="dl-prog">
                  <div className="bar">
                    <i style={{ width: `${(progress ?? 0) * 100}%` }} />
                  </div>
                  <span className="num">{progress === undefined ? "—" : `${Math.round(progress * 100)}%`}</span>
                </div>
                <div className={`dl-state ${cls}`}>
                  <i />
                  {STATUS_LABEL[source.status]}
                </div>
                <div className="row-dur num">{source.totalBytes ? filesize(source.totalBytes) : "—"}</div>
                <div className="dl-acts">
                  {capability.canOpen && (
                    <StageIconButton
                      icon="folder"
                      label="定位文件"
                      onClick={event => {
                        event.stopPropagation();
                        void runTaskAction(source.id, "open");
                      }}
                    />
                  )}
                  {capability.canPause && (
                    <StageIconButton
                      icon="pause"
                      label="暂停"
                      onClick={event => {
                        event.stopPropagation();
                        void runTaskAction(source.id, "pause");
                      }}
                    />
                  )}
                  {capability.canResume && (
                    <StageIconButton
                      icon="play"
                      label="继续"
                      onClick={event => {
                        event.stopPropagation();
                        void runTaskAction(source.id, "resume");
                      }}
                    />
                  )}
                  {capability.canRetry && (
                    <StageIconButton
                      icon="refresh"
                      label="重试"
                      onClick={event => {
                        event.stopPropagation();
                        void runTaskAction(source.id, "retry");
                      }}
                    />
                  )}
                  {capability.canDelete && (
                    <StageIconButton
                      icon="trash"
                      label="删除任务"
                      onClick={event => {
                        event.stopPropagation();
                        void runTaskAction(source.id, "delete");
                      }}
                    />
                  )}
                </div>
                {source.error && <div className="dl-err">{source.error}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DownloadList;
