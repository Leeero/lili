import { useEffect, useState, type CSSProperties } from "react";

import classNames from "classnames";

import { hslChannels } from "./tint";

interface StageCoverProps {
  /** 真实封面地址。加载失败或没有地址时回落到抽象封套。 */
  src?: string;
  alt: string;
  /** 封套主色相；真实封面仍保留它作为加载前的底色。 */
  hue?: number;
  hue2?: number;
  seed?: number;
  /** 明确无封面：走斜纹占位，而不是抽象封套。 */
  noCover?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * 封面。默认方形画幅（16:9 源图由上游统一居中裁切 1:1）。
 *
 * 网格瓦片（`.tile`）在 CSS 里把画幅放开到源图 16:9，见 `stage.css`；
 * 舞台封面与行缩略图仍是方形居中裁切。
 *
 * 无图时不画破图图标：有 `hue` 就生成确定性封套，`noCover` 则显示「无封面」。
 * 这与设计稿一致——抽象封套是原型里的正式视觉，不是开发占位。
 */
export const StageCover = ({ src, alt, hue = 210, hue2, seed = 0, noCover, className, style }: StageCoverProps) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  if (noCover) {
    return (
      <div
        className={classNames("cover cover-empty", className)}
        style={style}
        role="img"
        aria-label={`${alt}：无封面`}
      >
        <span>无封面</span>
      </div>
    );
  }

  const safeHue2 = hue2 ?? (hue + 44) % 360;
  const vars = {
    "--cover-a": hslChannels(hue, 72, 62),
    "--cover-b": hslChannels(safeHue2, 52, 36),
    "--cover-b2": hslChannels(safeHue2, 58, 13),
    "--cover-line": hslChannels(hue, 60, 70),
  } as CSSProperties;

  return (
    <div
      className={classNames("cover", className)}
      data-shape={((seed % 4) + 4) % 4}
      style={{ ...vars, ...style }}
      role="img"
      aria-label={`${alt} 封面`}
    >
      {src && !failed && (
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="cover-img" />
      )}
    </div>
  );
};

interface StageAvatarProps {
  name: string;
  hue?: number;
  size?: number;
  src?: string;
  className?: string;
}

export const StageAvatar = ({ name, hue = 210, size = 40, src, className }: StageAvatarProps) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const vars = {
    "--avatar-a": hslChannels(hue, 45, 46),
    "--avatar-b": hslChannels(hue + 40, 45, 24),
  } as CSSProperties;

  return (
    <span className={classNames("avatar", className)} style={{ ...vars, width: size, height: size }}>
      {src && !failed ? (
        <img src={src} alt={name} className="avatar-img" onError={() => setFailed(true)} />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  );
};
