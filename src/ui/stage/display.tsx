import type { CSSProperties, MouseEvent, ReactNode } from "react";

import classNames from "classnames";

import type { StageTrack } from "./types";

import { StageCover } from "./cover";
import { formatTime } from "./format";
import { StageIcon, type StageIconName } from "./icons";
import { StageButton, StageIconButton } from "./primitives";

/* ── 列表行 ───────────────────────────────────────────── */
export interface StageRowColumn {
  key?: string;
  width?: number;
  className?: string;
  node: ReactNode | ((track: StageTrack) => ReactNode);
}

interface StageRowProps {
  track: StageTrack;
  index?: number;
  current?: boolean;
  playing?: boolean;
  invalid?: boolean;
  compact?: boolean;
  showCover?: boolean;
  showSub?: boolean;
  actions?: boolean;
  favorite?: boolean;
  download?: boolean;
  tags?: ReactNode;
  sub?: ReactNode;
  duration?: ReactNode;
  columns?: readonly StageRowColumn[];
  /** 榜单名次：前 3 名用灯黄衬线数字。 */
  rank?: boolean;
  onPlay?: (track: StageTrack) => void;
  onDoubleClick?: (track: StageTrack) => void;
  onAction?: (
    action: "next" | "enqueue" | "favorite" | "download" | "menu",
    track: StageTrack,
    event?: MouseEvent<HTMLButtonElement>,
  ) => void;
}

const NOOP = () => undefined;
const EMPTY_COLUMNS: readonly StageRowColumn[] = [];

/** 行与表头共用同一列宽，避免表头随内容宽度漂移。 */
const rowGrid = (showCover: boolean, columns: readonly StageRowColumn[]) =>
  [
    "36px",
    showCover ? "40px" : null,
    "minmax(0, 1fr)",
    ...columns.map(column => (column.width ? `${column.width}px` : "auto")),
    "auto",
    "52px",
  ]
    .filter(Boolean)
    .join(" ");

export const StageRow = ({
  track,
  index,
  current = false,
  playing = false,
  invalid = false,
  showCover = true,
  showSub = true,
  actions = true,
  favorite = true,
  download = true,
  tags,
  sub,
  duration,
  columns = EMPTY_COLUMNS,
  rank = false,
  onPlay = NOOP,
  onDoubleClick,
  onAction = NOOP,
}: StageRowProps) => {
  const isInvalid = invalid || Boolean(track.invalid);
  const isCurrent = !isInvalid && current;
  const local = track.src === "local";
  const columnsStyle: CSSProperties | undefined = columns.length
    ? { gridTemplateColumns: rowGrid(showCover, columns) }
    : undefined;

  const subText =
    sub != null ? sub : `${track.creator}${track.parts && track.parts > 1 ? ` · ${track.parts} 个分P` : ""}`;

  return (
    <div
      className={classNames(
        "row",
        columns.length === 0 && "no-cols",
        isCurrent && "is-current",
        isInvalid && "is-invalid",
      )}
      data-id={track.id}
      style={columnsStyle}
      onDoubleClick={onDoubleClick ? () => onDoubleClick(track) : undefined}
    >
      <div className="row-lead">
        {isCurrent ? (
          <span className={classNames("eq", !playing && "paused")} aria-label="正在播放">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <span className={classNames(rank ? "rank" : "row-idx", rank ? index != null && index <= 3 && "top" : "num")}>
            {isInvalid ? "—" : (index ?? "")}
          </span>
        )}
        {!isInvalid && (
          <button
            type="button"
            className="row-play"
            aria-label={`${isCurrent && playing ? "暂停" : "播放"} ${track.title}`}
            onClick={() => onPlay(track)}
          >
            <StageIcon name={isCurrent && playing ? "pause" : "play"} size={14} />
          </button>
        )}
      </div>
      {showCover && (
        <StageCover
          src={track.cover}
          alt={track.title}
          hue={track.hue}
          hue2={track.hue2}
          seed={track.seed}
          noCover={track.noCover}
          className="row-cover"
        />
      )}
      <div className="row-main">
        <div className="row-title">
          <span className="t">{track.title}</span>
          <span className="by">{track.creator}</span>
          {tags}
        </div>
        {showSub && <div className="row-sub">{subText}</div>}
      </div>
      {columns.map((column, columnIndex) => (
        <div
          key={column.key ?? columnIndex}
          className={classNames("row-col", column.className)}
          style={column.width ? { width: column.width } : undefined}
        >
          {typeof column.node === "function" ? column.node(track) : column.node}
        </div>
      ))}
      {actions && (
        <div className="row-actions">
          {isInvalid ? (
            <StageIconButton icon="more" label="更多" size={16} onClick={event => onAction("menu", track, event)} />
          ) : (
            <>
              <StageIconButton icon="next" label="下一首播放" size={16} onClick={() => onAction("next", track)} />
              <StageIconButton icon="queue" label="加入队列" size={16} onClick={() => onAction("enqueue", track)} />
              {!local && favorite && (
                <StageIconButton
                  icon="heart"
                  label="收藏到收藏夹"
                  size={16}
                  onClick={() => onAction("favorite", track)}
                />
              )}
              {!local && download && (
                <StageIconButton
                  icon="download"
                  label="下载音频"
                  size={16}
                  onClick={() => onAction("download", track)}
                />
              )}
              <StageIconButton icon="more" label="更多" size={16} onClick={event => onAction("menu", track, event)} />
            </>
          )}
        </div>
      )}
      <div className="row-dur num">{duration ?? formatTime(track.duration)}</div>
    </div>
  );
};

interface StageRowsProps {
  tracks: readonly StageTrack[];
  compact?: boolean;
  head?: readonly ReactNode[];
  showCover?: boolean;
  currentId?: string;
  playing?: boolean;
  rowProps?: Omit<StageRowProps, "track" | "index" | "current" | "playing">;
}

export const StageRows = ({
  tracks,
  compact = false,
  head,
  showCover = true,
  currentId,
  playing,
  rowProps,
}: StageRowsProps) => (
  <div className={classNames("rows", compact && "compact")}>
    {head && head.length > 1 && (
      <div
        className={classNames("row-head", !rowProps?.columns?.length && "no-cols")}
        aria-hidden="true"
        style={rowProps?.columns?.length ? { gridTemplateColumns: rowGrid(showCover, rowProps.columns) } : undefined}
      >
        <span>{head[0]}</span>
        {showCover && <span />}
        <span>{head[1]}</span>
        {head.slice(2, -1).map((cell, index) => (
          <span key={index}>{cell}</span>
        ))}
        <span className="row-head-actions" />
        <span>{head[head.length - 1]}</span>
      </div>
    )}
    {tracks.map((track, index) => (
      <StageRow
        key={track.id}
        {...rowProps}
        track={track}
        index={index + 1}
        showCover={showCover}
        current={currentId === track.id}
        playing={playing}
      />
    ))}
  </div>
);

/* ── 瓦片 ─────────────────────────────────────────────── */
interface StageTileProps {
  track: StageTrack;
  sub?: ReactNode;
  current?: boolean;
  playing?: boolean;
  onPlay?: (track: StageTrack) => void;
}

export const StageTile = ({ track, sub, current = false, playing = false, onPlay = NOOP }: StageTileProps) => (
  <div className={classNames("tile", current && "is-current")} data-preview={track.id}>
    <div className="tile-cover">
      <StageCover
        src={track.cover}
        alt={track.title}
        hue={track.hue}
        hue2={track.hue2}
        seed={track.seed}
        noCover={track.noCover}
      />
      <button
        type="button"
        className="tile-play"
        aria-label={`${current && playing ? "暂停" : "播放"} ${track.title}`}
        onClick={() => onPlay(track)}
      >
        <StageIcon name={current && playing ? "pause" : "play"} size={16} />
      </button>
    </div>
    <div className="tile-title">{track.title}</div>
    <div className="tile-sub">{sub ?? track.creator}</div>
  </div>
);

interface StageTilesProps {
  tracks: readonly StageTrack[];
  currentId?: string;
  playing?: boolean;
  onPlay?: (track: StageTrack) => void;
  sub?: (track: StageTrack) => ReactNode;
}

export const StageTiles = ({ tracks, currentId, playing, onPlay, sub }: StageTilesProps) => (
  <div className="tiles">
    {tracks.map(track => (
      <StageTile
        key={track.id}
        track={track}
        sub={sub?.(track)}
        current={currentId === track.id}
        playing={playing}
        onPlay={onPlay}
      />
    ))}
  </div>
);

/* ── 页头 / 区块 ──────────────────────────────────────── */
interface StagePageHeadProps {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export const StagePageHead = ({ title, sub, actions, className }: StagePageHeadProps) => (
  <div className={classNames("page-head", className)}>
    <h1 className="page-title">{title}</h1>
    {sub && <p className="page-sub">{sub}</p>}
    {actions && <div className="page-actions">{actions}</div>}
  </div>
);

interface StageSectionProps {
  title: ReactNode;
  sub?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}

export const StageSection = ({ title, sub, extra, children, className }: StageSectionProps) => (
  <section className={classNames("sec", className)}>
    <div className="sec-head">
      <h2 className="sec-title">{title}</h2>
      {sub && <span className="sec-sub">{sub}</span>}
      <span className="sp" />
      {extra}
    </div>
    {children}
  </section>
);

/* ── 状态 / 骨架 ──────────────────────────────────────── */
export type StageStateKind = "empty" | "error" | "guest";

interface StageStateProps {
  kind: StageStateKind;
  icon?: StageIconName;
  title: ReactNode;
  desc?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export const StageState = ({ kind, icon, title, desc, actions, className }: StageStateProps) => {
  const defaultIcon: Record<StageStateKind, StageIconName> = { empty: "inbox", error: "alert", guest: "lock" };
  return (
    <div className={classNames("state", className)} role={kind === "error" ? "alert" : "status"}>
      <div className="state-ic">
        <StageIcon name={icon ?? defaultIcon[kind]} size={22} />
      </div>
      <h3 className="state-title">{title}</h3>
      {desc && <p className="state-desc">{desc}</p>}
      {actions && <div className="state-actions">{actions}</div>}
    </div>
  );
};

export type StageSkeletonKind = "rows" | "tiles" | "hero";

interface StageSkeletonProps {
  kind?: StageSkeletonKind;
  rows?: number;
}

export const StageSkeleton = ({ kind = "rows", rows = 8 }: StageSkeletonProps) => {
  if (kind === "tiles") {
    return (
      <div className="tiles" aria-busy="true" aria-label="加载中">
        {Array.from({ length: 8 }, (_, index) => (
          <div className="tile" key={index}>
            <div className="sk" style={{ aspectRatio: "16 / 9", borderRadius: "var(--r-frame)" }} />
            <div className="sk" style={{ height: 12, width: "70%", marginTop: 10 }} />
            <div className="sk" style={{ height: 10, width: "40%", marginTop: 8 }} />
          </div>
        ))}
      </div>
    );
  }

  if (kind === "hero") {
    return (
      <div aria-busy="true" aria-label="加载中">
        <div className="sk" style={{ height: 220, borderRadius: "var(--r-frame)" }} />
        <div className="sec">
          <div className="sk" style={{ height: 14, width: 120, marginBottom: 14 }} />
          <StageSkeleton rows={4} />
        </div>
      </div>
    );
  }

  return (
    <div aria-busy="true" aria-label="加载中">
      {Array.from({ length: rows }, (_, index) => (
        <div className="sk-row" key={index}>
          <i className="sk" style={{ width: 14, height: 10 }} />
          <i className="sk sq" />
          <span className="two">
            <i className="sk" />
            <i className="sk" />
          </span>
          <i className="sk" style={{ width: 32 }} />
        </div>
      ))}
    </div>
  );
};

interface StageGuestBarProps {
  children: ReactNode;
  action?: ReactNode;
}

export const StageGuestBar = ({ children, action }: StageGuestBarProps) => (
  <div className="guest-bar">
    <StageIcon name="lock" size={16} />
    <span>{children}</span>
    {action ?? <StageButton size="sm">登录</StageButton>}
  </div>
);

export const StageEq = ({ playing = true }: { playing?: boolean }) => (
  <span className={classNames("eq", !playing && "paused")} aria-label="正在播放">
    <i />
    <i />
    <i />
  </span>
);
