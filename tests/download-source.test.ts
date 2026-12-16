import { describe, expect, it } from "vitest";

import type { AudioStreamUrlResponse, Dash } from "../electron/ipc/api/types";
import type { WebInterfaceViewResponse } from "../electron/ipc/api/web-interface-view";

import {
  getStreamAudioBandwidth,
  pickAudioStreamSource,
  pickDashAudioSource,
  pickDashVideoSource,
  pickFirstCid,
  pickPlayableCid,
  sortAudio,
} from "../electron/ipc/download/source";
import { normalizeCid } from "../shared/media/cid";

const dashAudio = (id: number, bandwidth: number, baseUrl: string) =>
  ({ id, bandwidth, baseUrl, backupUrl: [`${baseUrl}.bak`] }) as never;

const streamResponse = (data: Partial<AudioStreamUrlResponse["data"]>, code = 0): AudioStreamUrlResponse =>
  ({ code, msg: code === 0 ? "success" : "fail", data }) as AudioStreamUrlResponse;

describe("下载地址选择", () => {
  it("音乐接口无 cdns 时判定为取不到地址（下架 / 试听限制 / 非会员取 FLAC）", () => {
    expect(pickAudioStreamSource(streamResponse({ cdns: [] }, 7201006))).toBeUndefined();
    expect(pickAudioStreamSource(undefined)).toBeUndefined();
  });

  it("音乐接口返回 cdns 时按 type 给出编码与带宽", () => {
    expect(pickAudioStreamSource(streamResponse({ cdns: ["https://cdn/audio.m4s"], type: 3 }))).toEqual({
      url: "https://cdn/audio.m4s",
      codecs: "flac",
      bandwidth: 0,
    });
    expect(pickAudioStreamSource(streamResponse({ cdns: ["https://cdn/audio.m4s"], type: 2 }))).toEqual({
      url: "https://cdn/audio.m4s",
      codecs: "aac",
      bandwidth: 320000,
    });
  });

  it("dash 音频按 FLAC > 杜比 > 最高码率 AAC 取流", () => {
    const dash = {
      audio: [dashAudio(30216, 64000, "https://cdn/aac-low.m4s"), dashAudio(30280, 192000, "https://cdn/aac-high.m4s")],
    } as unknown as Dash;
    expect(pickDashAudioSource(dash)?.url).toBe("https://cdn/aac-high.m4s");

    const withDolby = { ...dash, dolby: { type: 1, audio: [dashAudio(30250, 448000, "https://cdn/dolby.m4s")] } };
    expect(pickDashAudioSource(withDolby as unknown as Dash)?.url).toBe("https://cdn/dolby.m4s");

    const withFlac = {
      ...withDolby,
      flac: { display: true, audio: dashAudio(30251, 1000000, "https://cdn/flac.m4s") },
    };
    expect(pickDashAudioSource(withFlac as unknown as Dash)).toMatchObject({
      url: "https://cdn/flac.m4s",
      bandwidth: 1000000,
    });
  });

  it("dash 没有音频流时返回 undefined（交给调用方给出带上下文的错误）", () => {
    expect(pickDashAudioSource(undefined)).toBeUndefined();
    expect(pickDashAudioSource({ audio: [] } as unknown as Dash)).toBeUndefined();
  });

  it("dash 视频取首条并带上分辨率与整数帧率", () => {
    const dash = {
      video: [{ baseUrl: "https://cdn/video.m4s", width: 1920, height: 1080, frameRate: "59.94", codecs: "avc1" }],
    } as unknown as Dash;
    expect(pickDashVideoSource(dash)).toEqual({
      url: "https://cdn/video.m4s",
      codecs: "avc1",
      resolution: "1920*1080",
      frameRate: "59",
    });
  });

  it("稿件详情缺 data.cid 时回落到 pages[0].cid", () => {
    const byPages = { code: 0, data: { pages: [{ cid: 987 }] } } as unknown as WebInterfaceViewResponse;
    expect(pickFirstCid(byPages)).toBe(987);
    const byData = { code: 0, data: { cid: 123 } } as unknown as WebInterfaceViewResponse;
    expect(pickFirstCid(byData)).toBe(123);
    const failed = { code: -404, data: undefined } as unknown as WebInterfaceViewResponse;
    expect(pickFirstCid(failed)).toBeUndefined();
  });

  it("音频码率映射与原型一致", () => {
    expect([0, 1, 2, 3, -1].map(getStreamAudioBandwidth)).toEqual([128000, 192000, 320000, 0, 0]);
    expect(sortAudio([dashAudio(30216, 64000, "a"), dashAudio(30280, 192000, "b")]).map(item => item.id)).toEqual([
      30280, 30216,
    ]);
  });
});

describe("cid 规范化", () => {
  it("列表接口写的 0 / 空串当成缺失，交给按 bvid 重新取详情", () => {
    expect(normalizeCid("0")).toBeUndefined();
    expect(normalizeCid(0)).toBeUndefined();
    expect(normalizeCid("")).toBeUndefined();
    expect(normalizeCid(undefined)).toBeUndefined();
    expect(normalizeCid(null)).toBeUndefined();
    expect(normalizeCid("abc")).toBeUndefined();
    expect(normalizeCid(-12)).toBeUndefined();
    expect(normalizeCid(1.5)).toBeUndefined();
  });

  it("正整数原样保留（字符串与数字同一结果）", () => {
    expect(normalizeCid("123456789")).toBe("123456789");
    expect(normalizeCid(123456789)).toBe("123456789");
    expect(normalizeCid(" 987654 ")).toBe("987654");
  });
});

describe("可播放 cid 的选择", () => {
  const view = (cids: number[], code = 0) =>
    ({ code, data: { cid: cids[0], pages: cids.map(cid => ({ cid })) } }) as unknown as WebInterfaceViewResponse;

  it("列表给的 0 / aid 一律作废，回落到稿件 1P cid", () => {
    expect(pickPlayableCid(view([43673718694]), "0")).toBe("43673718694");
    expect(pickPlayableCid(view([43673718694]), 834108308)).toBe("43673718694");
    expect(pickPlayableCid(view([43673718694]), undefined)).toBe("43673718694");
  });

  it("多P下载选中的分P cid 命中清单时保留", () => {
    expect(pickPlayableCid(view([111, 222, 333]), "333")).toBe("333");
    expect(pickPlayableCid(view([111, 222, 333]), "999")).toBe("111");
  });

  it("稿件失效（无 pages）时返回 undefined，由调用方报出 view 的 code", () => {
    expect(
      pickPlayableCid({ code: -404, data: undefined } as unknown as WebInterfaceViewResponse, "0"),
    ).toBeUndefined();
    expect(pickPlayableCid(view([]), undefined)).toBeUndefined();
  });
});
