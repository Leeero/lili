import { useEffect, useId, type CSSProperties, type ReactNode } from "react";

import classNames from "classnames";

import { StageIcon, type StageIconName } from "./icons";

/* ── 菜单 ─────────────────────────────────────────────── */
export type StageMenuEntry =
  | { type: "separator" }
  | {
      type?: "item";
      key: string;
      label: ReactNode;
      icon?: StageIconName;
      checked?: boolean;
      danger?: boolean;
      disabled?: boolean;
      onSelect?: () => void;
    };

interface StageMenuProps {
  items: readonly StageMenuEntry[];
  label?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export const StageMenu = ({ items, label, className, style }: StageMenuProps) => (
  <div
    className={classNames("menu", className)}
    role="menu"
    aria-label={typeof label === "string" ? label : undefined}
    style={style}
  >
    {label && <div className="menu-label">{label}</div>}
    {items.map((item, index) =>
      item.type === "separator" ? (
        <div className="menu-sep" key={`sep-${index}`} role="separator" />
      ) : (
        <button
          key={item.key}
          type="button"
          className={classNames("menu-item", item.danger && "danger")}
          role="menuitem"
          disabled={item.disabled}
          onClick={item.onSelect}
        >
          {item.checked ? (
            <span className="chk">
              <StageIcon name="check" size={16} />
            </span>
          ) : (
            item.icon && <StageIcon name={item.icon} size={16} />
          )}
          <span>{item.label}</span>
        </button>
      ),
    )}
  </div>
);

/* ── 弹窗 ─────────────────────────────────────────────── */
interface StageModalProps {
  title: ReactNode;
  desc?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  onClose?: () => void;
  className?: string;
}

export const StageModal = ({ title, desc, children, actions, onClose, className }: StageModalProps) => {
  const titleId = useId();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return (
    <div
      className="modal-back"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className={classNames("modal", className)} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 className="modal-title" id={titleId}>
          {title}
        </h2>
        {desc && <p className="modal-desc">{desc}</p>}
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
};

/* ── 提示条 ───────────────────────────────────────────── */
export const StageToast = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={classNames("toast", className)} role="status">
    {children}
  </div>
);
