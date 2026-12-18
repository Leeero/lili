import { normalizeCid } from "@shared/media/cid";

import type { AudioStreamUrlResponse, Dash, DashAudio } from "../api/types";
import type { WebInterfaceViewResponse } from "../api/web-interface-view";

/**
 * 下载地址的选择规则（纯函数）。
 *
 * 从接口响应里挑出可下载的音频 / 视频地址，失败一律返回 `undefined` 交给调用方
 * 组装带上下文的错误 —— 这里不抛异常，便于单测覆盖「接口成功但没流」的各种形态。
 */

const audioQualitySort = [30257, 30216, 30259, 30260, 30232, 30280, 30250, 30251];

export interface PickedMedia {
  url: string;
  codecs?: string;
  bandwidth?: number;
}

/** 音频流按码率与品质排序（高码率优先）。 */
export function sortAudio(audio: DashAudio[]) {
  return audio.toSorted((a, b) => {
    if (a.bandwidth !== b.bandwidth) {
      return b.bandwidth - a.bandwidth;
    }

    const indexA = audioQualitySort.indexOf(a.id);
    const indexB = audioQualitySort.indexOf(b.id);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexB - indexA;
  });
}

/**
 * 获取B站历史音乐的音频带宽
 * @param type -1 试听片段；0 128K；1 192K；2 320K；3 FLAC
 * @returns 音频带宽
 */
export const getStreamAudioBandwidth = (type: number) => {
  switch (type) {
    case 0:
      return 128000;
    case 1:
      return 192000;
    case 2:
      return 320000;
    default:
      return 0;
  }
};

/** 音乐（sid）接口响应 → 音频地址；没有 `cdns` 通常是下架、试听限制或地区限制。 */
export const pickAudioStreamSource = (res?: AudioStreamUrlResponse): PickedMedia | undefined => {
  const url = res?.data?.cdns?.[0];
  if (!url) return undefined;
  const type = res?.data?.type ?? 0;
  return { url, codecs: type === 3 ? "flac" : "aac", bandwidth: getStreamAudioBandwidth(type) };
};

/** dash → 音频流：FLAC > 杜比 > 码率最高的 AAC。 */
export const pickDashAudioSource = (dash?: Dash): PickedMedia | undefined => {
  const best = dash?.flac?.audio ?? dash?.dolby?.audio?.[0] ?? sortAudio(dash?.audio ?? [])[0];
  const url = best?.baseUrl || best?.backupUrl?.[0];
  if (!url) return undefined;
  return { url, codecs: best?.codecs, bandwidth: best?.bandwidth };
};

/** dash → 最佳视频流、分辨率与帧率。 */
export const pickDashVideoSource = (
  dash?: Dash,
):
  | (Omit<PickedMedia, "codecs" | "bandwidth"> & {
      codecs?: string;
      resolution?: string;
      frameRate?: string;
    })
  | undefined => {
  const best = dash?.video?.[0];
  const url = best?.baseUrl || best?.backupUrl?.[0];
  if (!url) return undefined;
  const frameRate = best?.frameRate || best?.frame_rate;
  return {
    url,
    codecs: best?.codecs,
    resolution: best?.width != null && best?.height != null ? `${best.width}*${best.height}` : undefined,
    frameRate: frameRate ? String(Math.floor(Number(frameRate))) : "",
  };
};

/** 稿件详情 → 1P cid（列表接口通常只给 bvid，下载前需要补这一步）。 */
export const pickFirstCid = (res?: WebInterfaceViewResponse) => res?.data?.cid ?? res?.data?.pages?.[0]?.cid;

/**
 * 从稿件详情里挑出**真实可用**的 cid。
 *
 * 列表接口给的 cid 不可信：新歌接口一律返回 `"0"`，音乐榜单把 `related_archive.cid`
 * 填成 aid，用去请求 playurl 一律 -400 / -404。所以只有命中真实分P清单才沿用请求值
 * （多P下载选择器选的就是清单里的 cid），否则回落到 1P。
 */
export const pickPlayableCid = (
  view: WebInterfaceViewResponse | undefined,
  requested?: string | number | null,
): string | undefined => {
  const pages = (view?.data?.pages ?? [])
    .map(page => normalizeCid(page.cid))
    .filter((cid): cid is string => Boolean(cid));
  const first = normalizeCid(view?.data?.cid) ?? pages[0];
  const wanted = normalizeCid(requested);
  if (wanted && pages.includes(wanted)) return wanted;
  return first;
};
