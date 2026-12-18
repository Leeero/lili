import { useEffect, useState } from "react";

import { StageSelect } from "@/ui/stage/primitives";
import { defaultAppSettings } from "@shared/settings/app-settings";

export interface FontSelectProps {
  value?: string;
  onChange: (value: string) => void;
  className?: string;
}

export default function FontSelect({ value = defaultAppSettings.fontFamily, onChange }: FontSelectProps) {
  const [fonts, setFonts] = useState<Partial<IFontInfo>[]>([]);

  useEffect(() => {
    void window.electron.getFonts().then(list => {
      setFonts([{ name: "系统默认", familyName: defaultAppSettings.fontFamily }, ...list]);
    });
  }, []);

  const selectedValue = value === "system-default" ? "system-ui" : value;
  const current = fonts.find(font => (font.familyName ?? "system-ui") === selectedValue)?.name ?? "系统默认";
  return (
    <StageSelect
      label={current}
      menuLabel="选择字体"
      ariaLabel="字体"
      items={fonts.map(font => ({
        key: font.familyName ?? "system-ui",
        label: font.name ?? font.familyName ?? "系统默认",
        checked: (font.familyName ?? "system-ui") === selectedValue,
      }))}
      onSelect={key => onChange(key)}
    />
  );
}
