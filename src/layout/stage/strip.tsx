import { toggleMiniMode } from "@/common/utils/mini-player";
import { useStageTrack } from "@/features/player/stage-track";
import { usePlayList } from "@/store/play-list";
import { useStageUi } from "@/store/stage-ui";
import { StageCover } from "@/ui/stage/cover";
import { StageIcon } from "@/ui/stage/icons";
import { StageIconButton } from "@/ui/stage/primitives";

import { hueOf } from "./hue";

/** 工作灯：舞台收成右侧 56px 灯带。 */
export const StageStrip = () => {
  const view = useStageTrack();
  const isPlaying = usePlayList(state => state.isPlaying);
  const previous = usePlayList(state => state.prev);
  const next = usePlayList(state => state.next);
  const togglePlay = usePlayList(state => state.togglePlay);
  const setLights = useStageUi(state => state.setLights);

  return (
    <div className="strip" aria-label="舞台灯带">
      {view.ready && (
        <div className="strip-prog" aria-hidden="true">
          <i style={{ height: `${view.progress * 100}%` }} />
        </div>
      )}
      {view.ready ? (
        <button
          type="button"
          className="strip-cover"
          title={`展开舞台：${view.title}`}
          aria-label="展开舞台"
          onClick={() => setLights("house")}
        >
          <StageCover
            src={view.cover}
            alt={view.title}
            hue={hueOf(view.item)}
            seed={(view.item?.title.length ?? 0) % 4}
          />
        </button>
      ) : (
        <span className="strip-cover strip-cover-empty" />
      )}
      <span className="sp" />
      <StageIconButton icon="prev" label="上一首" onClick={() => void previous()} disabled={!view.ready} />
      <button
        type="button"
        className="tp tp-main strip-main"
        aria-label={isPlaying ? "暂停" : "播放"}
        onClick={() => void togglePlay()}
        disabled={!view.ready}
      >
        <StageIcon name={isPlaying ? "pause" : "play"} size={18} />
      </button>
      <StageIconButton icon="next" label="下一首" onClick={() => void next()} disabled={!view.ready} />
      <span className="sp" />
      <StageIconButton icon="mini" label="迷你播放器" onClick={() => void toggleMiniMode()} />
      <StageIconButton icon="expand" label="展开舞台（场灯）" onClick={() => setLights("house")} />
      <StageIconButton icon="window" label="暗场（舞台独占整窗）" onClick={() => setLights("dark")} />
    </div>
  );
};
