import fs from "node:fs";
import { URLSearchParams } from "node:url";

import { getWebInterfaceView } from "../api/web-interface-view";

export const ensureDir = async (dir: string) => {
  await fs.promises.mkdir(dir, { recursive: true });
};

export const removeDirOrFile = async (fsPath: string) => {
  await fs.promises.rm(fsPath, { recursive: true, force: true });
};

export const getVideoPages = async (bvid: string) => {
  const res = await getWebInterfaceView({ bvid });
  return (
    res?.data?.pages?.map(page => ({
      bvid,
      cid: page.cid,
      title: page.part,
      cover: page.first_frame,
    })) || []
  );
};

/** URL是否有效 */
export const isUrlValid = (url?: string): url is string => {
  if (!url) return false;
  const urlParams = new URLSearchParams(url);
  const deadline = urlParams.get("deadline");
  if (!deadline) return false;

  const now = Math.floor(Date.now() / 1000);
  return Number(deadline) > now;
};
