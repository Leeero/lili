import type { ReactNode } from "react";

import type { SwitchProps } from "@heroui/react";

import { twMerge } from "tailwind-merge";

import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageSegmented, StageSelect, StageSwitch } from "@/ui/stage/primitives";

interface SettingsSectionProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  rows?: boolean;
  className?: string;
  children: ReactNode;
}

/** 设置分组：标题 + 细线行，不套卡片。 */
export const SettingsSection = ({
  title,
  description,
  actions,
  rows = true,
  className,
  children,
}: SettingsSectionProps) => (
  <section className={twMerge("set-sec", className)}>
    <div className="set-sec-head">
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {actions && <div>{actions}</div>}
    </div>
    <div className={rows ? "set-rows" : "set-sec-body"}>{children}</div>
  </section>
);

interface SettingRowProps {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  alignStart?: boolean;
  className?: string;
}

export const SettingRow = ({ title, description, children, wide, alignStart, className }: SettingRowProps) => (
  <div className={twMerge("set-row", wide && "is-wide", alignStart && "is-align-start", className)}>
    <div>
      <div className="t">{title}</div>
      {description && <div className="d">{description}</div>}
    </div>
    <div className="ctl">{children}</div>
  </div>
);

/** 开关统一换成舞台的 38×22 样式，保留 HeroUI 的受控语义。 */
export const SettingsSwitch = ({ isSelected, onValueChange, ...props }: SwitchProps) => (
  <StageSwitch
    label={String(props["aria-label"] ?? "开关")}
    checked={Boolean(isSelected)}
    onChange={value => onValueChange?.(value)}
  />
);

export const SettingsSegmented = ({
  label,
  items,
  activeKey,
  onSelect,
}: {
  label?: string;
  items: readonly { key: string; label: ReactNode }[];
  activeKey: string;
  onSelect: (key: string) => void;
}) => <StageSegmented label={label} items={items} active={activeKey} onChange={onSelect} />;

export const SettingsSelect = ({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) => {
  const { menu, open, close } = useStageMenu();
  const current = options.find(option => option.value === value)?.label ?? options[0]?.label ?? "请选择";
  const items: StageMenuEntry[] = options.map(option => ({
    key: option.value,
    label: option.label,
    checked: option.value === value,
    onSelect: () => {
      onChange(option.value);
      close();
    },
  }));

  return (
    <>
      <StageSelect label={current} onClick={event => open("select", event)} />
      {menu?.kind === "select" && (
        <StageMenu
          items={items}
          label={label}
          style={{ position: "fixed", left: Math.max(8, menu.x), top: Math.max(8, menu.y - 40) }}
        />
      )}
    </>
  );
};
