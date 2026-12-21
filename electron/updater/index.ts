import { app, BrowserWindow } from "electron";
import isDev from "electron-is-dev";
import log from "electron-log";
import electronUpdater, { type UpdateDownloadedEvent } from "electron-updater";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { channel } from "../ipc/channel";

const { autoUpdater } = electronUpdater;

let checkForUpdatesInterval: NodeJS.Timeout | null = null;

/** 最近一次下载完成的安装包路径（macOS 手动安装需要它） */
let downloadedFile: string | null = null;

/**
 * 与 electron-updater 的 `getAppCacheDir()` 保持一致（AppAdapter.js）：
 * Electron 的 `app.getPath()` 不认 "cache"，只能自己按平台拼。
 */
const getAppCacheDir = () => {
  const homedir = os.homedir();
  if (process.platform === "win32") return process.env["LOCALAPPDATA"] || path.join(homedir, "AppData", "Local");
  if (process.platform === "darwin") return path.join(homedir, "Library", "Caches");
  return process.env["XDG_CACHE_HOME"] || path.join(homedir, ".cache");
};

/**
 * electron-updater 的缓存目录 = `path.join(baseCachePath, updaterCacheDirName)`。
 * 目录名由 electron-builder 写进随包的 app-update.yml，直接读它比猜命名规则可靠。
 */
const getUpdaterCacheDir = async () => {
  const fallback = `${app.getName()}-updater`;
  try {
    const yml = await fs.readFile(path.join(process.resourcesPath, "app-update.yml"), "utf8");
    const dirName = /^updaterCacheDirName:\s*(.+)$/m.exec(yml)?.[1]?.trim();
    return path.join(getAppCacheDir(), dirName || fallback);
  } catch {
    return path.join(getAppCacheDir(), fallback);
  }
};

/** 差分下载的基线文件（上一次下载的 zip 副本），以及它属于哪个版本的标记。 */
const DIFFERENTIAL_BASE_NAME = "update.zip";
const DIFFERENTIAL_BASE_VERSION_NAME = ".base-version";

/**
 * 清掉与当前运行版本不匹配的差分基线。
 *
 * electron-updater 的差分下载拿 `cacheDir/update.zip` 当基线，但
 * `DownloadedUpdateHelper.cleanCacheDirForPendingUpdate()` 只 `emptyDir(pending/)`，
 * 永远不会删这个文件。于是只要用户手动装过新版本（或 release 资产被重发），
 * `update.zip` 就停在旧版本，而 old blockmap 取自 `currentVersion` —— 两边对不上，
 * 重建出来必然是垃圾，sha512 校验失败后再回退全量下载。本项目包体 109MB，
 * 这一趟白跑一次就是 109MB 流量加十几秒。
 *
 * 判据：`update.zip` 只有在「它就是当前运行版本的包」时才是有效基线。下载完成时
 * 我们写入 `.base-version`，安装并重启后版本号对得上就保留，对不上就删。
 */
async function pruneStaleDifferentialBase() {
  const cacheDir = await getUpdaterCacheDir();
  const basePath = path.join(cacheDir, DIFFERENTIAL_BASE_NAME);
  const versionPath = path.join(cacheDir, DIFFERENTIAL_BASE_VERSION_NAME);

  const baseExists = await fs
    .access(basePath)
    .then(() => true)
    .catch(() => false);
  if (!baseExists) return;

  const baseVersion = await fs.readFile(versionPath, "utf8").catch(() => null);
  const currentVersion = app.getVersion();
  if (baseVersion?.trim() === currentVersion) return;

  log.info(
    `[updater] 差分基线版本 ${baseVersion?.trim() ?? "unknown"} 与当前 ${currentVersion} 不一致，删除 ${basePath}`,
  );
  await fs.rm(basePath, { force: true }).catch(() => {});
  await fs.rm(versionPath, { force: true }).catch(() => {});
}

const checkForUpdatesSafely = async () => {
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    log.warn("[updater] Failed to check for updates:", error);
  }
};

function setupAutoUpdater({ getMainWindow }: { getMainWindow: () => BrowserWindow | null }) {
  autoUpdater.logger = log;
  log.transports.file.level = "info";
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.autoRunAppAfterInstall = true;
  autoUpdater.allowPrerelease = true;

  if (isDev) {
    autoUpdater.updateConfigPath = path.resolve(process.cwd(), "electron/updater/dev-app-update.yml");
    autoUpdater.forceDevUpdateConfig = true;
    autoUpdater.autoRunAppAfterInstall = false;
  }

  autoUpdater.on("update-available", info => {
    const mainWindow = getMainWindow();
    mainWindow?.webContents.send(channel.app.onUpdateAvailable, {
      latestVersion: info.version,
      releaseNotes: info.releaseNotes,
    });
  });

  autoUpdater.on("download-progress", progressObj => {
    const mainWindow = getMainWindow();
    mainWindow?.webContents.send(channel.app.updateMessage, {
      status: "downloading",
      processInfo: progressObj,
    });
  });

  autoUpdater.on("error", error => {
    const mainWindow = getMainWindow();
    mainWindow?.webContents.send(channel.app.updateMessage, {
      status: "error",
      error: error instanceof Error ? error.message : String(error),
    });
  });

  autoUpdater.on("update-downloaded", (info: UpdateDownloadedEvent) => {
    downloadedFile = info.downloadedFile;
    // MacUpdater 在 emit 本事件前已把 zip 复制成 update.zip，这里补上版本标记。
    void getUpdaterCacheDir()
      .then(cacheDir => fs.writeFile(path.join(cacheDir, DIFFERENTIAL_BASE_VERSION_NAME), info.version, "utf8"))
      .catch(error => {
        log.warn("[updater] 写入差分基线版本标记失败:", error);
      });
    const mainWindow = getMainWindow();
    mainWindow?.webContents.send(channel.app.updateMessage, {
      status: "downloaded",
      downloadInfo: {
        filePath: info.downloadedFile,
      },
    });
  });

  // 开发环境由 HMR 提供代码更新，不应在每次 `pnpm dev` 启动时访问 GitHub
  // Releases。保留上面的配置与事件监听，使设置页的“手动检查更新”仍可显式
  // 调用 IPC；这里只禁止无用户操作的启动检查和每小时轮询。
  if (isDev) return;

  // 先清掉失效的差分基线，再检查更新，避免第一次下载就踩到坏基线。
  void pruneStaleDifferentialBase()
    .catch(error => {
      log.warn("[updater] 清理差分基线失败:", error);
    })
    .finally(() => {
      void checkForUpdatesSafely();
    });
  checkForUpdatesInterval = setInterval(
    () => {
      void checkForUpdatesSafely();
    },
    1 * 60 * 60 * 1000,
  );
}

const stopCheckForUpdates = () => {
  if (checkForUpdatesInterval) {
    clearInterval(checkForUpdatesInterval);
    checkForUpdatesInterval = null;
  }
};

const getDownloadedFile = () => downloadedFile;

export { autoUpdater, getDownloadedFile, setupAutoUpdater, stopCheckForUpdates };
