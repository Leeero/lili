import { app, session } from "electron";
import isDev from "electron-is-dev";
import log from "electron-log";

import { handleTrustedIpc } from "../security/ipc";
import { parseProxySettings } from "../security/validation";
import { autoUpdater, getDownloadedFile } from "../updater";
import { installMacUpdate } from "../updater/install-mac";
import { channel } from "./channel";

export const applyProxySettings = async (proxySettings?: ProxySettings) => {
  try {
    if (!proxySettings) {
      await session.defaultSession.setProxy({ mode: "direct" });
      return;
    }

    const validatedSettings = parseProxySettings(proxySettings);
    if (validatedSettings.type === "none") {
      await session.defaultSession.setProxy({ mode: "direct" });
      return;
    }

    const { type, host, port, username, password } = validatedSettings;

    const scheme = type === "http" ? "http" : type === "socks4" ? "socks4" : "socks5";

    const auth =
      username && password
        ? `${encodeURIComponent(username)}:${encodeURIComponent(password)}@`
        : username
          ? `${encodeURIComponent(username)}@`
          : "";

    const proxyRules = `${scheme}://${auth}${host}:${port}`;

    await session.defaultSession.setProxy({ proxyRules });
  } catch (error) {
    log.error("[proxy] Failed to apply proxy settings:", error);
  }
};

export function registerAppHandlers() {
  handleTrustedIpc(channel.app.getVersion, async () => {
    return app.getVersion();
  });

  handleTrustedIpc(channel.app.checkUpdate, async (): Promise<CheckAppUpdateResult> => {
    try {
      const res = await autoUpdater.checkForUpdates();

      if (res?.isUpdateAvailable) {
        return {
          isUpdateAvailable: res?.isUpdateAvailable,
          latestVersion: res?.updateInfo?.version as string,
          releaseNotes: res?.updateInfo?.releaseNotes as string,
        };
      }

      return {
        isUpdateAvailable: false,
      };
    } catch (error) {
      return {
        isUpdateAvailable: false,
        error: String(error instanceof Error ? error?.message : "无法获取更新信息"),
      };
    }
  });

  handleTrustedIpc(channel.app.downloadUpdate, async () => {
    await autoUpdater.downloadUpdate();
  });

  handleTrustedIpc(channel.app.quitAndInstall, async (): Promise<InstallAppUpdateResult> => {
    // Windows / AppImage 走 electron-updater 自带的 Squirrel 安装。
    if (process.platform !== "darwin") {
      autoUpdater.quitAndInstall();
      return { ok: true };
    }

    // macOS 是 ad-hoc 签名，Squirrel.Mac 装不了，自己解压覆盖再重启。
    const zipPath = getDownloadedFile();
    if (!zipPath) {
      return { ok: false, error: "没有可用的更新包，请重新检查更新" };
    }

    try {
      await installMacUpdate(zipPath);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log.error("[updater] macOS 安装更新失败：", error);
      return { ok: false, error: message };
    }

    app.relaunch();
    app.exit(0);
    return { ok: true };
  });

  handleTrustedIpc(channel.app.isDev, async () => {
    return isDev;
  });

  handleTrustedIpc(channel.app.setProxySettings, async (_, proxySettings: ProxySettings) => {
    await applyProxySettings(proxySettings);
  });
}
