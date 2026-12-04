import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router";

import { useShallow } from "zustand/react/shallow";

import ScrollContainer from "@/components/scroll-container";
import { useAppUpdateStore } from "@/store/app-update";
import { useSettings } from "@/store/settings";
import { SegmentedControl, type SegmentItem } from "@/ui/primitives/segmented-control";

import LibrarySettings from "./library-settings";
import ProxySettings from "./proxy-settings";
import { SettingsSection } from "./settings-layout";
import ShortcutSettingsPage from "./shortcut-settings";
import { SystemSettingsTab } from "./system-settings";

const useSystemSettingsForm = () => {
  const [appVersion, setAppVersion] = useState<string>("");
  const {
    fontFamily,
    primaryColor,
    backgroundColor,
    borderRadius,
    downloadPath,
    closeWindowOption,
    autoStart,
    audioQuality,
    hiddenLibraryKeys,
    displayMode,
    ffmpegPath,
    themeMode,
    pageTransition,
    showSearchHistory,
    proxySettings,
    reportPlayHistory,
    autoPauseOnLock,
    autoPauseOnAudioDeviceLost,
    autoPauseResumeOnUnlock,
  } = useSettings(
    useShallow(s => ({
      fontFamily: s.fontFamily,
      primaryColor: s.primaryColor,
      backgroundColor: s.backgroundColor,
      borderRadius: s.borderRadius,
      downloadPath: s.downloadPath,
      closeWindowOption: s.closeWindowOption,
      autoStart: s.autoStart,
      audioQuality: s.audioQuality,
      hiddenLibraryKeys: s.hiddenLibraryKeys,
      displayMode: s.displayMode,
      ffmpegPath: s.ffmpegPath,
      themeMode: s.themeMode,
      pageTransition: s.pageTransition,
      showSearchHistory: s.showSearchHistory,
      proxySettings: s.proxySettings,
      reportPlayHistory: s.reportPlayHistory,
      autoPauseOnLock: s.autoPauseOnLock,
      autoPauseOnAudioDeviceLost: s.autoPauseOnAudioDeviceLost,
      autoPauseResumeOnUnlock: s.autoPauseResumeOnUnlock,
    })),
  );
  const updateSettings = useSettings(s => s.update);
  const { isUpdateAvailable, latestVersion } = useAppUpdateStore(
    useShallow(s => ({
      isUpdateAvailable: s.isUpdateAvailable ?? false,
      latestVersion: s.latestVersion,
    })),
  );

  const { control, watch, setValue, reset } = useForm<AppSettings>({
    defaultValues: {
      fontFamily,
      primaryColor,
      backgroundColor,
      borderRadius,
      downloadPath,
      closeWindowOption,
      autoStart,
      audioQuality,
      hiddenLibraryKeys,
      displayMode,
      ffmpegPath,
      themeMode,
      pageTransition,
      showSearchHistory,
      proxySettings: proxySettings ?? {
        type: "none",
        host: "",
        port: undefined,
        username: "",
        password: "",
      },
      reportPlayHistory,
      autoPauseOnLock,
      autoPauseOnAudioDeviceLost,
      autoPauseResumeOnUnlock,
    },
  });

  useEffect(() => {
    const subscription = watch((values, { name }) => {
      if (!name) return;
      const patch = { [name]: (values as any)[name] } as Partial<AppSettings>;
      updateSettings(patch);
      if (name === "proxySettings" && values.proxySettings && window.electron?.setProxySettings) {
        window.electron.setProxySettings(values.proxySettings as ProxySettings);
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, updateSettings]);

  // 导入配置或其它页面修改设置后，同步表单，而不是依赖整页刷新。
  useEffect(() => {
    reset({
      ...useSettings.getState().getSettings(),
      proxySettings: useSettings.getState().proxySettings ?? {
        type: "none",
        host: "",
        port: undefined,
        username: "",
        password: "",
      },
    });
  }, [
    audioQuality,
    autoPauseOnAudioDeviceLost,
    autoPauseOnLock,
    autoPauseResumeOnUnlock,
    autoStart,
    backgroundColor,
    borderRadius,
    closeWindowOption,
    displayMode,
    downloadPath,
    ffmpegPath,
    fontFamily,
    hiddenLibraryKeys,
    pageTransition,
    primaryColor,
    proxySettings,
    reportPlayHistory,
    reset,
    showSearchHistory,
    themeMode,
  ]);

  useEffect(() => {
    window.electron.getAppVersion().then(v => setAppVersion(v));
  }, []);

  return {
    appVersion,
    audioQuality,
    control,
    isUpdateAvailable,
    latestVersion,
    setValue,
  };
};

const SETTINGS_TABS = ["general", "playback", "download", "shortcut", "advanced", "about"] as const;
type SettingsTab = (typeof SETTINGS_TABS)[number];

const SETTINGS_NAV_ITEMS = [
  { key: "general", label: "常规" },
  { key: "playback", label: "播放" },
  { key: "download", label: "下载与本地" },
  { key: "shortcut", label: "快捷键" },
  { key: "advanced", label: "高级" },
  { key: "about", label: "关于" },
] as const satisfies ReadonlyArray<{ key: SettingsTab; label: string }>;

const SettingsDetails = ({ selectedTab }: { selectedTab: SettingsTab }) => {
  const system = useSystemSettingsForm();

  const tabItems: SegmentItem[] = SETTINGS_NAV_ITEMS.map(item => ({
    key: item.key,
    label: item.label,
    href: `/settings?tab=${item.key}`,
  }));

  const renderContent = () => {
    switch (selectedTab) {
      case "general":
        return (
          <>
            <SystemSettingsTab {...system} section="general" />
            <LibrarySettings control={system.control} />
          </>
        );
      case "playback":
        return <SystemSettingsTab {...system} section="playback" />;
      case "download":
        return (
          <>
            <SystemSettingsTab {...system} section="download" />
            <p className="settings4188-empty-note mt-6">
              本地音乐目录仍在「本地音乐」页面中管理，已有目录配置保持不变。
            </p>
          </>
        );
      case "shortcut":
        return <ShortcutSettingsPage />;
      case "advanced":
        return (
          <SettingsSection title="网络代理" description="为应用访问在线服务配置代理连接" rows={false}>
            <ProxySettings control={system.control} />
          </SettingsSection>
        );
      case "about":
        return <SystemSettingsTab {...system} section="about" />;
    }
  };

  return (
    <ScrollContainer enableBackToTop resetOnChange={selectedTab} className="h-full w-full">
      <div className="settings4188-page">
        <SegmentedControl
          className="settings4188-tabs mb-[26px] max-md:mb-[20px]"
          label="设置分类"
          items={tabItems}
          activeKey={selectedTab}
          variant="underline"
        />
        {renderContent()}
      </div>
    </ScrollContainer>
  );
};

const SettingsPage = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const tabParam = params.get("tab");
  const selectedTab = SETTINGS_TABS.includes(tabParam as SettingsTab) ? (tabParam as SettingsTab) : "general";

  useEffect(() => {
    if (tabParam !== selectedTab) navigate(`/settings?tab=${selectedTab}`, { replace: true });
  }, [navigate, selectedTab, tabParam]);

  return <SettingsDetails selectedTab={selectedTab} />;
};

export default SettingsPage;
