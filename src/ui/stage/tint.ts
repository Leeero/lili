/**
 * 舞台光取色。
 *
 * 设计规则（README §5.1 / §7 风险表）：
 * - 色相来自当前封面，换歌只取一次，不做逐帧；
 * - 取不到（跨域、纯色、加载失败、没有封面）时回退到色相 212 / 饱和度 20% / 亮度 55%；
 * - 不把取色结果写进浏览区，只写舞台的 `--tint` / `--tint-rgb`。
 */
export interface StageTint {
  /** 0–360 */
  h: number;
  /** 0–100 */
  s: number;
  /** 0–100 */
  l: number;
}

export const DEFAULT_TINT: StageTint = { h: 212, s: 20, l: 55 };

const SAMPLE_SIZE = 32;
const MIN_SATURATION = 12;

export const isUsableTint = (tint: StageTint | null | undefined): tint is StageTint =>
  Boolean(tint) &&
  Number.isFinite(tint?.h) &&
  Number.isFinite(tint?.s) &&
  Number.isFinite(tint?.l) &&
  tint!.s >= MIN_SATURATION;

export const normalizeTint = (tint: StageTint | null | undefined): StageTint => {
  if (!isUsableTint(tint)) return DEFAULT_TINT;
  return {
    h: ((Math.round(tint.h) % 360) + 360) % 360,
    s: Math.min(70, Math.max(MIN_SATURATION, Math.round(tint.s))),
    l: Math.min(68, Math.max(38, Math.round(tint.l))),
  };
};

/** `hsl` → `r g b` 三通道字符串，供 CSS 的 tint-rgb 变量使用。 */
export const hslChannels = (h: number, s: number, l: number): string => {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.min(100, Math.max(0, s)) / 100;
  const ln = Math.min(100, Math.max(0, l)) / 100;
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const channel = (t: number) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [channel(hn + 1 / 3), channel(hn), channel(hn - 1 / 3)].map(v => Math.round(v * 255)).join(" ");
};

export const tintToRgbChannels = (tint: StageTint): string => hslChannels(tint.h, tint.s, tint.l);

export const tintStyle = (tint: StageTint): Record<string, string> => {
  const safe = normalizeTint(tint);
  return {
    "--tint": `${safe.h} ${safe.s}% ${safe.l}%`,
    "--tint-rgb": tintToRgbChannels(safe),
  };
};

/**
 * 从图片取主色。
 *
 * 用 canvas 缩到 32×32 后取「平均色」再转 HSL；比取单像素稳定，也不做聚类。
 * 返回 null 表示这张图不可用（加载失败 / 全灰 / 跨域污染画布），调用方使用回退值。
 */
export const extractTintFromImage = (src: string): Promise<StageTint | null> =>
  new Promise(resolve => {
    if (!src || typeof document === "undefined" || typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onerror = () => resolve(null);
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = SAMPLE_SIZE;
        canvas.height = SAMPLE_SIZE;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) {
          resolve(null);
          return;
        }
        context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        const data = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 8) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          count += 1;
        }
        if (!count) {
          resolve(null);
          return;
        }
        const tint = rgbToHsl(r / count, g / count, b / count);
        resolve(isUsableTint(tint) ? normalizeTint(tint) : null);
      } catch {
        // 跨域图片会污染 canvas：按设计回退，不抛错。
        resolve(null);
      }
    };
    image.src = src;
  });

const rgbToHsl = (r: number, g: number, b: number): StageTint => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: DEFAULT_TINT.h, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h: h * 360, s: s * 100, l: l * 100 };
};

/** 把取色结果写到元素上（舞台根节点）。 */
export const applyTint = (element: HTMLElement | null, tint: StageTint | null | undefined) => {
  if (!element) return;
  const style = tintStyle(normalizeTint(tint));
  element.style.setProperty("--tint", style["--tint"]);
  element.style.setProperty("--tint-rgb", style["--tint-rgb"]);
};
