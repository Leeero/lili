import { useEffect, useState } from "react";

import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageSelect } from "@/ui/stage/primitives";
import { defaultAppSettings } from "@shared/settings/app-settings";

export interface FontSelectProps {
  value?: string;
  onChange: (value: string) => void;
  className?: string;
}

export default function FontSelect({ value = defaultAppSettings.fontFamily, onChange }: FontSelectProps) {
  const [fonts, setFonts] = useState<Partial<IFontInfo>[]>([]);
  const { menu, open, close } = useStageMenu();

  useEffect(() => {
    void window.electron.getFonts().then(list => {
      setFonts([{ name: "系统默认", familyName: defaultAppSettings.fontFamily }, ...list]);
    });
  }, []);

  const selectedValue = value === "system-default" ? "system-ui" : value;
  const current = fonts.find(font => (font.familyName ?? "system-ui") === selectedValue)?.name ?? "系统默认";
  const items: StageMenuEntry[] = fonts.map(font => ({
    key: font.familyName ?? "system-ui",
    label: font.name ?? font.familyName ?? "系统默认",
    checked: (font.familyName ?? "system-ui") === selectedValue,
    onSelect: () => {
      onChange(font.familyName ?? "system-ui");
      close();
    },
  }));

  return (
    <>
      <StageSelect label={current} onClick={event => open("font", event)} />
      {menu?.kind === "font" && (
        <StageMenu
          items={items}
          label="选择字体"
          style={{
            position: "fixed",
            left: Math.max(8, Math.min(menu.x, window.innerWidth - 240)),
            top: Math.max(8, menu.y - 40),
          }}
        />
      )}
    </>
  );
}
