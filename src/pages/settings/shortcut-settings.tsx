import React from "react";

import { addToast } from "@heroui/react";
import { useShallow } from "zustand/react/shallow";

import AsyncButton from "@/components/async-button";
import ShortcutKeyInput from "@/components/shortcut-key-input";
import { useShortcutSettings } from "@/store/shortcuts";

import { SettingsSection, SettingsSwitch } from "./settings-layout";

const ShortcutSettingsPage = () => {
  const { shortcuts, globalShortcuts, enableGlobalShortcuts, refresh, update, reset } = useShortcutSettings(
    useShallow(state => ({
      shortcuts: state.shortcuts,
      globalShortcuts: state.globalShortcuts,
      enableGlobalShortcuts: state.enableGlobalShortcuts,
      refresh: state.refresh,
      update: state.update,
      reset: state.reset,
    })),
  );

  const handleChangeShortcut = (id: ShortcutCommand, shortcut: string) => {
    const updatedShortcuts = shortcuts.map(s => (s.id === id ? { ...s, shortcut } : s));

    const finalShortcuts = updatedShortcuts.map(s => {
      // 空快捷键不会冲突
      if (!s.shortcut) {
        return { ...s, isConflict: false, error: undefined };
      }
      const existing = updatedShortcuts.find(other => other.id !== s.id && other.shortcut === s.shortcut);
      return {
        ...s,
        isConflict: !!existing,
        error: existing ? `与“${existing.name}”冲突` : undefined,
      };
    });

    update({ shortcuts: finalShortcuts });
  };

  const handleChangeGlobalShortcut = async (id: ShortcutCommand, shortcut: string) => {
    if (shortcut) {
      const existing = globalShortcuts.find(g => g.id !== id && g.shortcut === shortcut);
      if (existing) {
        addToast({
          title: `与${existing.name}冲突`,
          color: "danger",
        });
        return;
      }

      const registerSuccess = await window.electron.registerShortcut({
        id,
        accelerator: shortcut,
      });

      if (!registerSuccess) {
        addToast({
          title: "与系统或其他应用快捷键冲突",
          color: "danger",
        });
        return;
      }
    } else {
      await window.electron.unregisterShortcut(id);
    }
    const newShortcuts = globalShortcuts.map(s =>
      s.id === id ? { ...s, shortcut, isConflict: false, error: undefined } : s,
    );
    update({ globalShortcuts: newShortcuts });
  };

  const handleToggleEnableGlobalShortcut = async (enabled: boolean) => {
    update({
      enableGlobalShortcuts: enabled,
    });

    if (enabled) {
      await window.electron.registerAllShortcuts();
    } else {
      await window.electron.unregisterAllShortcuts();
    }

    await refresh();
  };

  const handleReset = async () => {
    reset();
    await window.electron.registerAllShortcuts();
    await refresh();
  };

  return (
    <SettingsSection
      title="快捷键"
      description="设置应用内操作与系统全局控制按键"
      actions={
        <AsyncButton size="sm" radius="md" variant="flat" onPress={handleReset}>
          恢复默认
        </AsyncButton>
      }
      rows={false}
    >
      <div className="settings4188-shortcut">
        <div className="settings4188-shortcut-grid settings4188-shortcut-head">
          <div>功能说明</div>
          <div>应用内快捷键</div>
          <div>全局快捷键</div>
        </div>

        {shortcuts.map(item => {
          const globalShortcut = globalShortcuts.find(g => g.id === item.id) as ShortcutItem;

          return (
            <div key={item.id} className="settings4188-shortcut-grid settings4188-shortcut-row">
              <div className="settings4188-shortcut-name">{item.name}</div>
              <ShortcutKeyInput
                value={item.shortcut}
                onChange={v => handleChangeShortcut(item.id, v)}
                isInvalid={item.isConflict}
                errorMessage={item.error}
              />
              {Boolean(globalShortcut) && (
                <ShortcutKeyInput
                  value={globalShortcut.shortcut}
                  onChange={v => handleChangeGlobalShortcut(globalShortcut.id, v)}
                  isDisabled={!enableGlobalShortcuts}
                  isInvalid={globalShortcut.isConflict}
                  errorMessage="与系统或其他应用快捷键冲突"
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="settings4188-shortcut-foot">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <SettingsSwitch
            aria-label="启用全局快捷键"
            isSelected={enableGlobalShortcuts}
            onValueChange={value => void handleToggleEnableGlobalShortcut(value)}
          />
          <span>启用全局快捷键</span>
        </span>
      </div>
    </SettingsSection>
  );
};

export default ShortcutSettingsPage;
