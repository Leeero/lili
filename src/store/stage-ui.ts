import { create } from "zustand";

export type StageLights = "house" | "dark" | "work";
export type StagePanel = "lyrics" | "parts" | "queue";

interface State {
  /** 场灯：常驻舞台；暗场：舞台独占；工作灯：收成右侧灯带。 */
  lights: StageLights;
  /** 舞台下半区当前页签。暗场里 lyrics 固定在中栏，右侧在 queue / parts 间切换。 */
  panel: StagePanel;
  /** 当前曲目是否以视频画面展示（仅在线视频）。 */
  video: boolean;
  /** 暗场视频时是否展开歌词 / 队列面板；关闭时画面独占。 */
  videoPanel: boolean;
  /** 分P 搜索词。 */
  partQuery: string;
}

interface Actions {
  setLights: (lights: StageLights) => void;
  setPanel: (panel: StagePanel) => void;
  setVideo: (video: boolean) => void;
  toggleVideo: () => void;
  setVideoPanel: (open: boolean) => void;
  setPartQuery: (query: string) => void;
  /** 换歌时收起视频，避免新曲目沿用上一首的画面。 */
  resetForTrack: () => void;
}

/**
 * 舞台的灯光与面板状态。
 *
 * 不落盘：灯光属于当前会话的观看状态，冷启动回到场灯；这也避免截图比对
 * 依赖上一次运行残留。播放数据仍在 `play-list` / `play-progress`。
 */
export const useStageUi = create<State & Actions>(set => ({
  lights: "house",
  panel: "lyrics",
  video: false,
  videoPanel: false,
  partQuery: "",
  setLights: lights => set({ lights }),
  setPanel: panel => set(state => ({ panel, videoPanel: state.videoPanel })),
  setVideo: video => set({ video, videoPanel: false }),
  toggleVideo: () => set(state => ({ video: !state.video, videoPanel: false })),
  setVideoPanel: open => set({ videoPanel: open }),
  setPartQuery: partQuery => set({ partQuery }),
  resetForTrack: () => set({ video: false, videoPanel: false, partQuery: "" }),
}));
