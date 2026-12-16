import got from "got";

import type { AudioStreamUrlResponse } from "./types";

import { getCookieString } from "../../network/cookie";
import { UserAgent } from "../../network/user-agent";
import { userStore } from "../../store";

export const getAudioWebStreamUrl = async (songid: string | number) => {
  const cookie = await getCookieString();
  const mid = userStore.get("mid") || "";
  // 会员状态 0:无 1:有（见 service/user-info.ts）。注意不要写 `|| 2` ——
  // 那会把「未开通」的 0 变成真值，非会员于是按 FLAC(3) 取流，接口不给 cdns，
  // 下载就以 "can't get audio url" 失败。与渲染侧播放的判定保持一致。
  const quality = userStore.get("vipStatus") ? 3 : 2;

  const response = await got.get("https://api.bilibili.com/audio/music-service-c/url", {
    searchParams: {
      mid: mid,
      songid,
      quality,
      privilege: 2,
      platform: "web",
    },
    headers: {
      Cookie: cookie,
      Referer: "https://www.bilibili.com/",
      Origin: "https://www.bilibili.com",
      "User-Agent": UserAgent,
    },
    responseType: "json",
  });

  return response.body as AudioStreamUrlResponse;
};
