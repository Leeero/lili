import React from "react";
import { Controller, useWatch } from "react-hook-form";
import type { Control, UseFormSetValue } from "react-hook-form";

import { Button, Form, Input, Select, SelectItem } from "@heroui/react";
import { RiExternalLinkLine, RiFileListLine, RiLayoutGridFill, RiListView } from "@remixicon/react";

import FontSelect from "@/components/font-select";
import UpdateCheckButton from "@/components/update-check-button";
import { SegmentedControl, type SegmentItem } from "@/ui/primitives/segmented-control";

import ImportExport from "./export-import";
import { SettingRow, SettingsSection, SettingsSwitch } from "./settings-layout";

type SystemSettingsTabProps = {
  appVersion: string;
  audioQuality: AudioQuality;
  control: Control<AppSettings>;
  isUpdateAvailable: boolean;
  latestVersion?: string;
  setValue: UseFormSetValue<AppSettings>;
  section: "general" | "playback" | "download" | "about";
};

const DISPLAY_MODE_ITEMS: SegmentItem[] = [
  {
    key: "list",
    label: (
      <>
        <RiListView size={16} />
        列表
      </>
    ),
  },
  {
    key: "card",
    label: (
      <>
        <RiLayoutGridFill size={16} />
        网格
      </>
    ),
  },
  {
    key: "compact",
    label: (
      <>
        <RiFileListLine size={16} />
        紧凑
      </>
    ),
  },
];

const CLOSE_WINDOW_ITEMS: SegmentItem[] = [
  { key: "hide", label: "隐藏到托盘" },
  { key: "exit", label: "直接退出" },
];

export const SystemSettingsTab = ({
  appVersion,
  audioQuality,
  control,
  isUpdateAvailable,
  latestVersion,
  setValue,
  section,
}: SystemSettingsTabProps) => {
  // 「解锁后自动继续播放」只在锁屏暂停开启时才有意义，用 watch 让它跟着联动显示
  const autoPauseOnLock = useWatch({ control, name: "autoPauseOnLock" });

  return (
    <Form className="settings4188-sections">
      {section === "general" && (
        <>
          <SettingsSection title="外观与显示">
            <SettingRow title="数据显示样式" description="选择媒体内容的显示样式">
              <Controller
                control={control}
                name="displayMode"
                render={({ field }) => (
                  <SegmentedControl
                    label="数据显示样式"
                    items={DISPLAY_MODE_ITEMS}
                    activeKey={field.value}
                    onSelect={key => field.onChange(key)}
                    size="compact"
                  />
                )}
              />
            </SettingRow>
            <SettingRow title="字体" description="选择界面显示的字体">
              <Controller
                control={control}
                name="fontFamily"
                render={({ field }) => (
                  <FontSelect className="w-[200px] max-sm:w-full" value={field.value} onChange={field.onChange} />
                )}
              />
            </SettingRow>
          </SettingsSection>
          <SettingsSection title="搜索与系统行为">
            <SettingRow title="显示搜索历史" description="在搜索框中显示搜索历史记录">
              <Controller
                control={control}
                name="showSearchHistory"
                render={({ field }) => (
                  <SettingsSwitch aria-label="显示搜索历史" isSelected={field.value} onValueChange={field.onChange} />
                )}
              />
            </SettingRow>
            <SettingRow title="窗口关闭" description="选择窗口关闭时的行为">
              <Controller
                control={control}
                name="closeWindowOption"
                render={({ field }) => (
                  <SegmentedControl
                    label="窗口关闭行为"
                    items={CLOSE_WINDOW_ITEMS}
                    activeKey={field.value}
                    onSelect={key => field.onChange(key)}
                    size="compact"
                  />
                )}
              />
            </SettingRow>
            <SettingRow title="开机自启动" description="系统登录后自动启动应用">
              <Controller
                control={control}
                name="autoStart"
                render={({ field }) => (
                  <SettingsSwitch aria-label="开机自启动" isSelected={field.value} onValueChange={field.onChange} />
                )}
              />
            </SettingRow>
          </SettingsSection>
        </>
      )}

      {section === "playback" && (
        <>
          <SettingsSection title="播放偏好">
            <SettingRow
              title="音质偏好"
              description={
                <>
                  {audioQuality === "auto" && "自动选择最高音质"}
                  {audioQuality === "lossless" && "FLAC / Hi-Res"}
                  {audioQuality === "high" && "180-320 kbps"}
                  {audioQuality === "medium" && "100-140 kbps"}
                  {audioQuality === "low" && "60-80 kbps"}
                </>
              }
            >
              <Controller
                control={control}
                name="audioQuality"
                render={({ field }) => (
                  <div className="w-[200px] max-sm:w-full">
                    <Select
                      disallowEmptySelection
                      aria-label="音质偏好"
                      selectedKeys={field.value ? new Set([field.value]) : new Set()}
                      onSelectionChange={keys => {
                        const value = Array.from(keys)[0] as AudioQuality;
                        field.onChange(value);
                      }}
                    >
                      <SelectItem key="auto">自动</SelectItem>
                      <SelectItem key="lossless">无损</SelectItem>
                      <SelectItem key="high">高品质</SelectItem>
                      <SelectItem key="medium">中等</SelectItem>
                      <SelectItem key="low">低品质</SelectItem>
                    </Select>
                  </div>
                )}
              />
            </SettingRow>
            <SettingRow title="上报本机播放记录" description="将播放进度同步到Bilibili服务器">
              <Controller
                control={control}
                name="reportPlayHistory"
                render={({ field }) => (
                  <SettingsSwitch
                    aria-label="上报本机播放记录"
                    isSelected={field.value}
                    onValueChange={field.onChange}
                  />
                )}
              />
            </SettingRow>
          </SettingsSection>

          <SettingsSection title="自动暂停">
            <SettingRow title="锁屏或休眠时暂停" description="人离开电脑时自动静音，回来不会突然出声">
              <Controller
                control={control}
                name="autoPauseOnLock"
                render={({ field }) => (
                  <SettingsSwitch
                    aria-label="锁屏或休眠时暂停"
                    isSelected={field.value}
                    onValueChange={field.onChange}
                  />
                )}
              />
            </SettingRow>
            <SettingRow
              title="耳机或音频输出设备断开时暂停"
              description="拔出耳机、蓝牙断开时立即静音，避免从扬声器漏音"
            >
              <Controller
                control={control}
                name="autoPauseOnAudioDeviceLost"
                render={({ field }) => (
                  <SettingsSwitch
                    aria-label="耳机或音频输出设备断开时暂停"
                    isSelected={field.value}
                    onValueChange={field.onChange}
                  />
                )}
              />
            </SettingRow>
            {autoPauseOnLock && (
              <SettingRow title="解锁后自动继续播放" description="仅当刚才由系统暂停、且没有切换歌曲时生效">
                <Controller
                  control={control}
                  name="autoPauseResumeOnUnlock"
                  render={({ field }) => (
                    <SettingsSwitch
                      aria-label="解锁后自动继续播放"
                      isSelected={field.value}
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </SettingRow>
            )}
          </SettingsSection>
        </>
      )}

      {section === "download" && (
        <SettingsSection title="下载与本地工具">
          <SettingRow title="下载目录" description="选择音视频保存的位置" wide>
            <Controller
              control={control}
              name="downloadPath"
              render={({ field }) => (
                <div className="flex w-full items-center gap-2">
                  {/* 只读而非禁用：路径由右侧「选择」修改，输入框本身不应呈现「坏了」的灰化态。 */}
                  <Input
                    aria-label="下载目录"
                    isReadOnly
                    placeholder="选择文件夹"
                    value={field.value}
                    onValueChange={field.onChange}
                  />
                  <Button
                    variant="flat"
                    onPress={async () => {
                      const path = await window.electron.selectDirectory();
                      if (path) setValue("downloadPath", path, { shouldDirty: true, shouldTouch: true });
                    }}
                  >
                    选择
                  </Button>
                </div>
              )}
            />
          </SettingRow>
          <SettingRow title="FFmpeg 路径" description="手动指定 FFmpeg 可执行文件路径" wide>
            <Controller
              control={control}
              name="ffmpegPath"
              render={({ field }) => (
                <div className="flex w-full items-center gap-2">
                  <Input
                    aria-label="FFmpeg 路径"
                    isReadOnly
                    placeholder="自动检测"
                    value={field.value}
                    onValueChange={field.onChange}
                  />
                  <Button
                    variant="flat"
                    onPress={async () => {
                      const path = await window.electron.selectFile();
                      if (path) setValue("ffmpegPath", path, { shouldDirty: true, shouldTouch: true });
                    }}
                  >
                    选择
                  </Button>
                </div>
              )}
            />
          </SettingRow>
        </SettingsSection>
      )}

      {section === "about" && (
        <>
          <SettingsSection title="关于 lili">
            <SettingRow
              title={`当前版本 ${appVersion || "—"}`}
              description={
                isUpdateAvailable && latestVersion ? `发现新版本 ${latestVersion}` : "检查是否有新的应用版本"
              }
            >
              <UpdateCheckButton />
            </SettingRow>
            <SettingRow title="配置文件" description="导出当前设置，或从 JSON 文件导入">
              <ImportExport />
            </SettingRow>
          </SettingsSection>

          {/* 上游署名与许可。改名不改变上游许可证的 Notices 条款：
              Required Notice 行必须逐字出现在任何分发副本中，所以这里不做任何加工。 */}
          <SettingsSection title="上游与授权">
            <SettingRow
              title="基于 wood3n/biu 二次开发"
              description="lili 是 Biu 音乐播放器的非官方二开版本，基础能力全部来自上游"
            >
              <Button
                size="sm"
                variant="flat"
                startContent={<RiExternalLinkLine size={18} />}
                onPress={() => window.electron.openExternal("https://github.com/wood3n/biu")}
              >
                上游仓库
              </Button>
            </SettingRow>
            <div className="settings4188-license">
              <div className="settings4188-row-title">PolyForm Noncommercial License 1.0.0</div>
              <div className="settings4188-row-desc">
                沿用上游许可，仅限非商业用途。任何分发副本都须随附许可证原文，并完整保留下面的署名行
              </div>
              <code>Required Notice: Copyright (c) 2022–2025 wood3n</code>
            </div>
          </SettingsSection>
        </>
      )}
    </Form>
  );
};
