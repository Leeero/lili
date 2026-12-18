import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  type ReactNode,
} from "react";

import classNames from "classnames";

import { StageIcon, type StageIconName } from "./icons";

/* ── 视口贴边 ─────────────────────────────────────────── */

interface ViewportFit {
  left: number;
  top: number;
  /** 浮层比视口还高：由 `[data-contained]` 的 max-height 就地滚动。 */
  contained: boolean;
}

/**
 * 固定坐标浮层的视口贴边。
 *
 * 舞台工具条、列表行「更多」这类浮层用 `position: fixed` + 触发按钮的屏幕坐标，
 * 贴在窗口下沿时会整块被窗口裁掉（暗场时工具条几乎贴底）。这里在挂载、窗口尺寸变化、
 * 条目数变化后量一次自然尺寸，把浮层夹进视口：优先保持原位置，放不下才向上 / 向左收，
 * 仍然超出视口高度就交给 `[data-contained]` 的 max-height 就地滚动。
 */
const useViewportFit = (
  ref: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  left: number | null,
  top: number | null,
  signature: string | number,
) => {
  const [fit, setFit] = useState<ViewportFit | null>(null);

  useLayoutEffect(() => {
    const menu = ref.current;
    if (!enabled || left === null || top === null || !menu) {
      setFit(null);
      return;
    }
    const place = () => {
      // 上一次的 max-height 会把高度压扁，量自然高度前先摘掉。
      menu.style.maxHeight = "none";
      const box = menu.getBoundingClientRect();
      menu.style.maxHeight = "";
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const available = viewportHeight - MENU_VIEWPORT_PAD * 2;
      const height = Math.min(box.height, available);
      const next: ViewportFit = {
        left: Math.max(MENU_VIEWPORT_PAD, Math.min(left, viewportWidth - box.width - MENU_VIEWPORT_PAD)),
        top: Math.max(MENU_VIEWPORT_PAD, Math.min(top, viewportHeight - MENU_VIEWPORT_PAD - height)),
        contained: box.height > available,
      };
      setFit(previous =>
        previous && previous.left === next.left && previous.top === next.top && previous.contained === next.contained
          ? previous
          : next,
      );
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [ref, enabled, left, top, signature]);

  return fit;
};

/** 从 `style` 里取固定坐标；非数字（百分比等）或不是 fixed 时不做贴边。 */
const fixedAnchors = (style?: CSSProperties) => ({
  enabled: style?.position === "fixed",
  left: typeof style?.left === "number" ? style.left : null,
  top: typeof style?.top === "number" ? style.top : null,
});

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

/** 菜单最小宽与贴边留白，对齐原型 `openMenu()` 的 196 / 8 / 6。 */
const MENU_MIN_WIDTH = 196;
const MENU_VIEWPORT_PAD = 8;
const MENU_ANCHOR_GAP = 6;

interface StageMenuProps {
  items: readonly StageMenuEntry[];
  label?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /**
   * 触发元素。传入后菜单自己贴到它下方：左边缘对齐、与元素同宽（不小于 196），
   * 下方放不下时翻到上方，左右夹进视口，并在滚动 / 缩放时跟随。
   * 行内「更多」这类贴右侧的菜单继续用 `style` 自行定位。
   */
  anchorElement?: HTMLElement | null;
  /** 打开后把焦点交给第一个可用项；方向键 / Home / End 在项间移动，Esc 请求关闭。 */
  focusOnOpen?: boolean;
  onRequestClose?: () => void;
}

export const StageMenu = ({
  items,
  label,
  className,
  style,
  anchorElement,
  focusOnOpen = false,
  onRequestClose,
}: StageMenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [anchored, setAnchored] = useState<CSSProperties | null>(null);
  const itemCount = items.length;
  const anchors = fixedAnchors(style);
  const fit = useViewportFit(menuRef, !anchorElement && anchors.enabled, anchors.left, anchors.top, itemCount);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!anchorElement || !menu) return;
    const place = () => {
      const anchor = anchorElement.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      const width = Math.max(MENU_MIN_WIDTH, Math.min(anchor.width, viewportWidth - MENU_VIEWPORT_PAD * 2));
      // 先定宽再量高：宽度会换行，高度依赖宽度。
      menu.style.width = `${width}px`;
      const height = menu.getBoundingClientRect().height;
      const left = Math.min(
        Math.max(anchor.left, MENU_VIEWPORT_PAD),
        Math.max(MENU_VIEWPORT_PAD, viewportWidth - width - MENU_VIEWPORT_PAD),
      );
      const below = anchor.bottom + MENU_ANCHOR_GAP;
      const above = anchor.top - MENU_ANCHOR_GAP - height;
      const fitsBelow = below + height <= viewportHeight - MENU_VIEWPORT_PAD;
      const top =
        fitsBelow || above < MENU_VIEWPORT_PAD
          ? Math.max(MENU_VIEWPORT_PAD, Math.min(below, viewportHeight - MENU_VIEWPORT_PAD - height))
          : above;
      setAnchored({ left, top, width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchorElement, itemCount]);

  const focusedRef = useRef(false);
  useLayoutEffect(() => {
    // 位置落定前元素是 hidden，聚焦会静默失败，所以等 `anchored` 生效后再交给第一项。
    if (!focusOnOpen || !anchored || focusedRef.current) return;
    const first = menuRef.current?.querySelector<HTMLElement>(".menu-item:not([disabled])");
    if (!first) return;
    first.focus({ preventScroll: true });
    focusedRef.current = true;
  }, [focusOnOpen, anchored]);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const menu = menuRef.current;
    if (!menu) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onRequestClose?.();
      return;
    }
    if (event.key === "Tab") {
      onRequestClose?.();
      return;
    }
    const rows = [...menu.querySelectorAll<HTMLElement>(".menu-item:not([disabled])")];
    if (!rows.length) return;
    const current = rows.indexOf(document.activeElement as HTMLElement);
    const focusAt = (index: number) => {
      event.preventDefault();
      rows[(index + rows.length) % rows.length].focus({ preventScroll: true });
    };
    if (event.key === "ArrowDown") focusAt(current + 1);
    else if (event.key === "ArrowUp") focusAt(current - 1);
    else if (event.key === "Home") focusAt(0);
    else if (event.key === "End") focusAt(rows.length - 1);
  };

  return (
    <div
      ref={menuRef}
      className={classNames("menu", className)}
      role="menu"
      tabIndex={-1}
      data-anchored={anchorElement ? "" : undefined}
      data-contained={fit?.contained ? "" : undefined}
      aria-label={typeof label === "string" ? label : undefined}
      style={{
        ...(anchorElement
          ? {
              position: "fixed" as const,
              left: anchored?.left ?? 0,
              top: anchored?.top ?? 0,
              visibility: anchored ? "visible" : "hidden",
            }
          : null),
        ...style,
        ...(fit ? { left: fit.left, top: fit.top } : null),
      }}
      onKeyDown={onKeyDown}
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
};

/* ── 小浮层 ───────────────────────────────────────────── */
interface StagePopoverProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** 固定坐标的临时浮层（音量等）：与 `StageMenu` 共用同一套视口贴边。 */
export const StagePopover = ({ children, className, style }: StagePopoverProps) => {
  const popRef = useRef<HTMLDivElement>(null);
  const anchors = fixedAnchors(style);
  const fit = useViewportFit(popRef, anchors.enabled, anchors.left, anchors.top, "");
  return (
    <div
      ref={popRef}
      className={classNames("menu", className)}
      data-contained={fit?.contained ? "" : undefined}
      style={{ ...style, ...(fit ? { left: fit.left, top: fit.top } : null) }}
    >
      {children}
    </div>
  );
};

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
