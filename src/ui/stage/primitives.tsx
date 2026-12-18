import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";

import classNames from "classnames";

import { StageIcon, type StageIconName } from "./icons";
import { StageMenu } from "./overlay";

/* ── 按钮 ─────────────────────────────────────────────── */
export type StageButtonVariant = "default" | "lamp" | "ghost" | "danger";
export type StageButtonSize = "md" | "sm";

interface StageButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StageButtonVariant;
  size?: StageButtonSize;
  icon?: StageIconName;
  iconOnly?: boolean;
  round?: boolean;
  block?: boolean;
  children?: ReactNode;
}

const BUTTON_VARIANT: Record<StageButtonVariant, string> = {
  default: "",
  lamp: "btn-lamp",
  ghost: "btn-ghost",
  danger: "btn-danger",
};

export const StageButton = ({
  variant = "default",
  size = "md",
  icon,
  iconOnly = false,
  round = false,
  block = false,
  className,
  type = "button",
  children,
  ...props
}: StageButtonProps) => (
  <button
    {...props}
    type={type}
    className={classNames(
      "btn",
      BUTTON_VARIANT[variant],
      size === "sm" && "btn-sm",
      iconOnly && "btn-icon",
      round && "btn-round",
      block && "btn-block",
      className,
    )}
  >
    {icon && <StageIcon name={icon} size={size === "sm" ? 14 : 16} />}
    {children && <span>{children}</span>}
  </button>
);

/* ── 图标按钮 ─────────────────────────────────────────── */
interface StageIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: StageIconName;
  label: string;
  pressed?: boolean;
  size?: number;
}

export const StageIconButton = ({
  icon,
  label,
  pressed,
  size = 18,
  className,
  type = "button",
  ...props
}: StageIconButtonProps) => (
  <button
    {...props}
    type={type}
    className={classNames("ib", pressed && "on", className)}
    title={label}
    aria-label={label}
    aria-pressed={pressed}
  >
    <StageIcon name={icon} size={size} />
  </button>
);

/* ── 标签 / 分段 / 药丸 ───────────────────────────────── */
export type StageTagVariant = "default" | "lamp" | "bad" | "ok" | "solid";

export const StageTag = ({ variant = "default", children }: { variant?: StageTagVariant; children: ReactNode }) => (
  <span className={classNames("tag", variant !== "default" && `tag-${variant}`)}>{children}</span>
);

export interface StageTabItem {
  key: string;
  label: ReactNode;
  count?: number;
}

interface StageTabsProps {
  items: readonly StageTabItem[];
  active: string;
  onChange: (key: string) => void;
  label?: string;
  className?: string;
}

export const StageTabs = ({ items, active, onChange, label, className }: StageTabsProps) => (
  <div className={classNames("tabs", className)} role="tablist" aria-label={label}>
    {items.map(item => (
      <button
        key={item.key}
        type="button"
        className="tab"
        role="tab"
        aria-selected={item.key === active}
        onClick={() => onChange(item.key)}
      >
        <span>{item.label}</span>
        {item.count != null && <span className="cnt num">{item.count}</span>}
      </button>
    ))}
  </div>
);

interface StageSegmentedProps {
  items: readonly { key: string; label: ReactNode; ariaLabel?: string }[];
  active: string;
  onChange: (key: string) => void;
  label?: string;
  className?: string;
}

export const StageSegmented = ({ items, active, onChange, label, className }: StageSegmentedProps) => (
  <div className={classNames("seg", className)} role="group" aria-label={label}>
    {items.map(item => (
      <button
        key={item.key}
        type="button"
        aria-label={item.ariaLabel}
        aria-pressed={item.key === active}
        onClick={() => onChange(item.key)}
      >
        {item.label}
      </button>
    ))}
  </div>
);

interface StageChipProps {
  label: ReactNode;
  active?: boolean;
  count?: number;
  onClick?: () => void;
  className?: string;
}

export const StageChip = ({ label, active = false, count, onClick, className }: StageChipProps) => (
  <button type="button" className={classNames("chip", className)} aria-pressed={active} onClick={onClick}>
    <span>{label}</span>
    {count != null && <span className="cnt num">{count}</span>}
  </button>
);

interface StageSwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export const StageSwitch = ({ label, checked, onChange, className }: StageSwitchProps) => (
  <button
    type="button"
    className={classNames("switch", className)}
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
  />
);

export interface StageSelectItem {
  key: string;
  label: ReactNode;
  checked?: boolean;
  disabled?: boolean;
}

interface StageSelectProps {
  label: ReactNode;
  onClick?: ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
  className?: string;
  /**
   * 传入选项后组件自己管下拉：贴控件下方、左对齐、与控件同宽，Esc / 点外部关闭。
   * 不传时保持「纯按钮 + 调用方自己开菜单」的旧行为。
   */
  items?: readonly StageSelectItem[];
  onSelect?: (key: string) => void;
  /** 下拉头部的说明文字（如「代理类型」）。 */
  menuLabel?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
}

export const StageSelect = ({
  label,
  onClick,
  className,
  items,
  onSelect,
  menuLabel,
  ariaLabel,
  disabled,
}: StageSelectProps) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const hasMenu = Boolean(items?.length);
  const menuOpen = open && hasMenu;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".menu") || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={classNames("select", className)}
        aria-haspopup={hasMenu ? "menu" : undefined}
        aria-expanded={hasMenu ? menuOpen : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={event => {
          onClick?.(event);
          if (hasMenu) setOpen(value => !value);
        }}
        onKeyDown={event => {
          if (!hasMenu || menuOpen) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{label}</span>
        <StageIcon name="down" size={14} />
      </button>
      {menuOpen && (
        <StageMenu
          items={(items ?? []).map(item => ({
            key: item.key,
            label: item.label,
            checked: item.checked,
            disabled: item.disabled,
            onSelect: () => {
              setOpen(false);
              buttonRef.current?.focus({ preventScroll: true });
              onSelect?.(item.key);
            },
          }))}
          label={menuLabel}
          anchorElement={buttonRef.current}
          focusOnOpen
          onRequestClose={() => {
            setOpen(false);
            buttonRef.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
};

export const StageField = ({ className, ...props }: ComponentPropsWithRef<"input">) => (
  <input {...props} className={classNames("field", className)} />
);
