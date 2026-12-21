import { app } from "electron";
import log from "electron-log";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const run = async (command: string, args: string[]) => {
  const { stderr } = await execFileAsync(command, args, { maxBuffer: 32 * 1024 * 1024 });
  if (stderr?.trim()) log.warn(`[updater] ${command} stderr: ${stderr.trim()}`);
};

/** app.getAppPath() 指向 <bundle>.app/Contents/Resources/app.asar，往上三层就是 .app 包。 */
const getRunningBundlePath = () => path.resolve(app.getAppPath(), "..", "..", "..");

const readBundleVersion = async (bundlePath: string) => {
  const { stdout } = await execFileAsync(
    "/usr/libexec/PlistBuddy",
    ["-c", "Print :CFBundleShortVersionString", path.join(bundlePath, "Contents", "Info.plist")],
    { maxBuffer: 1024 * 1024 },
  );
  return stdout.trim();
};

/**
 * macOS 原地安装更新。
 *
 * 本项目是 ad-hoc 签名（TeamIdentifier 为空），Squirrel.Mac 拒绝安装，
 * 所以 electron-updater 的 quitAndInstall 在 macOS 上走不通。这里自己完成
 * 解压 → 备份旧包 → 覆盖 → 由调用方重启，任一步失败都回滚到旧包。
 *
 * 注意：不要改成让用户去 ~/Library/Caches 里手动拖 zip —— 那个目录随时会被
 * 清理，而且从缓存里解压出来的包可能残缺（只有 app.asar，缺 Info.plist）。
 */
export async function installMacUpdate(zipPath: string): Promise<{ bundlePath: string; version: string }> {
  const bundlePath = getRunningBundlePath();
  if (!bundlePath.endsWith(".app")) {
    throw new Error(`当前不是打包后的 .app，无法原地安装：${bundlePath}`);
  }

  const parentDir = path.dirname(bundlePath);
  await fs.access(parentDir, fs.constants.W_OK).catch(() => {
    throw new Error(`安装目录不可写：${parentDir}`);
  });

  await fs.access(zipPath).catch(() => {
    throw new Error(`更新包不存在或已被清理：${zipPath}`);
  });

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "lili-update-"));
  const extractedApp = path.join(workDir, path.basename(bundlePath));

  log.info(`[updater] 解压更新包 ${zipPath} -> ${workDir}`);
  await run("ditto", ["-x", "-k", zipPath, workDir]);

  // 解压必须完整：缺 Info.plist 的包装进去就是一个打不开的应用。
  await fs.access(path.join(extractedApp, "Contents", "Info.plist")).catch(() => {
    throw new Error(`更新包解压不完整，缺少 Info.plist：${extractedApp}`);
  });

  const version = await readBundleVersion(extractedApp);
  log.info(`[updater] 准备安装 ${version} 到 ${bundlePath}`);

  // 备份放在同一个目录，保证 rename 是同卷操作（跨卷会 EXDEV）。
  const backupPath = path.join(parentDir, `.${path.basename(bundlePath)}.backup-${Date.now()}`);
  let backedUp = false;

  try {
    await fs.rename(bundlePath, backupPath);
    backedUp = true;
    await run("ditto", [extractedApp, bundlePath]);
  } catch (error) {
    log.error("[updater] 安装失败，回滚：", error);
    if (backedUp) {
      await fs.rm(bundlePath, { recursive: true, force: true }).catch(() => {});
      await fs.rename(backupPath, bundlePath).catch(rollbackError => {
        log.error(`[updater] 回滚失败，旧包保留在 ${backupPath}`, rollbackError);
      });
    }
    throw error;
  }

  await fs.rm(backupPath, { recursive: true, force: true }).catch(cleanupError => {
    log.warn(`[updater] 旧包备份清理失败：${backupPath}`, cleanupError);
  });
  await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});

  log.info(`[updater] 安装完成，准备重启 ${bundlePath}`);
  return { bundlePath, version };
}
