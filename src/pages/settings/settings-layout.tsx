import type { ReactNode } from "react";

import { Switch, type SwitchProps } from "@heroui/react";
import { twMerge } from "tailwind-merge";

interface SettingsSectionProps {
  title: ReactNode;
  description?: ReactNode;
  /** 分组标题右侧的操作位（如「恢复默认」）。 */
  actions?: ReactNode;
  /**
   * 是否把 children 包进 `.settings4188-rows`。
   * 表格、勾选组、许可原文这类整块内容用 `false`，避免被行栅格约束。
   */
  rows?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * 设置页分组。
 *
 * 页面语法与已实现的发现音乐 / 下载管理页一致：页头之下直接铺分组，
 * 分组只用「标题 + 细线行」，不再套卡片。几何见 `settings-4188.css`。
 */
export const SettingsSection = ({
  title,
  description,
  actions,
  rows = true,
  className,
  children,
}: SettingsSectionProps) => (
  <section className={twMerge("settings4188-section", className)}>
    <header className="settings4188-section-head">
      <div className="settings4188-section-copy">
        <h2>{title}</h2>
        {description && <p className="settings4188-section-desc">{description}</p>}
      </div>
      {actions && <div className="settings4188-section-actions">{actions}</div>}
    </header>
    <div className={rows ? "settings4188-rows" : "settings4188-section-body"}>{children}</div>
  </section>
);

interface SettingRowProps {
  title: ReactNode;
  description?: ReactNode;
  /** 行右侧控件。 */
  children: ReactNode;
  /** 宽控件（路径选择、较长的分段组）。 */
  wide?: boolean;
  /** 控件与标题首行对齐，而不是垂直居中。 */
  alignStart?: boolean;
  className?: string;
}

/** 设置行：标题/说明在左，控件在右；行与行之间只有一条 1px 分隔线。 */
export const SettingRow = ({ title, description, children, wide, alignStart, className }: SettingRowProps) => (
  <div className={twMerge("settings4188-row", wide && "is-wide", alignStart && "is-align-start", className)}>
    <div className="settings4188-row-text">
      <div className="settings4188-row-title">{title}</div>
      {description && <div className="settings4188-row-desc">{description}</div>}
    </div>
    <div className="settings4188-row-control">{children}</div>
  </div>
);

/**
 * 开关。
 *
 * HeroUI 的默认主色是蓝色（`--heroui-primary: 212 100% 46.67%`），与 4188 的
 * 紫色强调冲突；这里只换色值，几何继续用 HeroUI 的 `size="sm"`（40 × 24），
 * 避免自己维护一套开关的拖动、焦点与读屏行为。
 */
export const SettingsSwitch = (props: SwitchProps) => (
  <Switch
    {...props}
    size="sm"
    disableAnimation
    classNames={{
      base: "settings4188-switch",
      wrapper:
        "bg-[var(--lili-4188-surface-pressed)] group-data-[selected=true]:bg-[var(--lili-4188-action)] group-data-[focus-visible=true]:outline-[var(--lili-4188-focus)]",
      thumb: "bg-[var(--lili-4188-text-primary)] shadow-none",
    }}
  />
);
