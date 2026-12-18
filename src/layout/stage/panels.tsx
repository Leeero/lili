import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router";

import type { PlayData } from "@/store/play-list";

import { getActiveLyricIndex } from "@/components/lyrics/model";
import { useTrackFallback } from "@/components/lyrics/use-track-fallback";
import { useTrackLyrics } from "@/components/lyrics/use-track-lyrics";
import { StageCover } from "@/ui/stage/cover";
import { formatTime } from "@/ui/stage/format";
import { StageIconButton } from "@/ui/stage/primitives";

interface LyricsPanelProps {
  item?: PlayData;
  currentTime: number;
  onSeek: (seconds: number) => void;
}

export const LyricsPanel = ({ item, currentTime, onSeek }: LyricsPanelProps) => {
  const navigate = useNavigate();
  const { lines, source, loading } = useTrackLyrics(item);
  const active = getActiveLyricIndex(lines, Math.round(currentTime * 1000));
  const { desc, posts, loading: fallbackLoading } = useTrackFallback(lines.length === 0 && !loading ? item : undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current?.closest<HTMLElement>(".panel-scroll");
    const current = container?.querySelector<HTMLElement>(".lyric.on");
    if (!container || !current) return;
    container.scrollTop = current.offsetTop - container.clientHeight / 2 + current.clientHeight / 2;
  }, [active, item?.id]);

  if (loading) {
    return <div className="lyric-note">歌词加载中…</div>;
  }

  if (!lines.length) {
    return (
      <div ref={scrollRef}>
        <div className="panel-head">
          <span>没有歌词</span>
        </div>
        <div className="lyric-note">
          {item ? `「${item.pageTitle || item.title}」暂时没有歌词。` : "当前没有播放内容。"}
        </div>
        {item && (
          <>
            {desc && <p className="lyric-note lyric-desc">{desc}</p>}
            {fallbackLoading && <div className="lyric-note">正在读取简介与投稿…</div>}
            {posts.length > 0 && (
              <>
                <div className="panel-head" style={{ marginTop: 6 }}>
                  <span>同一创作者的投稿</span>
                </div>
                {posts.slice(0, 4).map(post => (
                  <button
                    key={post.bvid}
                    type="button"
                    className="qrow"
                    onClick={() => navigate(`/track/${post.bvid}`)}
                  >
                    {post.cover ? (
                      <img className="qrow-cover" src={post.cover} alt="" loading="lazy" />
                    ) : (
                      <span className="qrow-cover qrow-cover-empty" />
                    )}
                    <span className="qrow-main">
                      <span className="qrow-t">{post.title}</span>
                      <span className="qrow-s">{post.duration ? `时长 ${post.duration}` : "B站投稿"}</span>
                    </span>
                    <span />
                  </button>
                ))}
              </>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div ref={scrollRef}>
      <div className="panel-head">
        <span>{source === "subtitle" ? "视频字幕" : "标准歌词"}</span>
      </div>
      {lines.map((line, index) => (
        <button
          key={`${line.time}-${index}`}
          type="button"
          className={`lyric ${index === active ? "on" : ""}`}
          onClick={() => onSeek(line.time / 1000)}
        >
          {line.text}
        </button>
      ))}
    </div>
  );
};

interface PartsPanelProps {
  item?: PlayData;
  parts: PlayData[];
  currentId?: string;
  query: string;
  onQuery: (query: string) => void;
  onPlay: (item: PlayData) => void;
}

export const PartsPanel = ({ item, parts, currentId, query, onQuery, onPlay }: PartsPanelProps) => {
  const titles = parts.map(part => part.pageTitle || part.title);
  const filtered = parts.filter((part, index) => !query || titles[index].includes(query));

  return (
    <>
      <div className="panel-head">
        <span>{parts.length > 1 ? `${parts.length} 个分P` : "分P"}</span>
      </div>
      {parts.length > 1 && (
        <input
          className="field part-search"
          type="search"
          value={query}
          placeholder="搜索分集"
          aria-label="搜索分集"
          onChange={event => onQuery(event.target.value)}
        />
      )}
      {filtered.length === 0 && <div className="lyric-note">没有匹配的分集。</div>}
      {filtered.map(part => {
        const index = parts.indexOf(part);
        return (
          <button
            key={part.id}
            type="button"
            className={`part-row ${part.id === currentId ? "is-current" : ""}`}
            onClick={() => onPlay(part)}
          >
            <span className="n num">{index + 1}</span>
            <span className="t">{part.pageTitle || part.title}</span>
            <span className="d num">{formatTime(part.duration || item?.duration || 0)}</span>
          </button>
        );
      })}
    </>
  );
};

interface QueuePanelProps {
  list: PlayData[];
  playId?: string;
  onPlay: (item: PlayData) => void;
  onNext: (item: PlayData) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  note?: ReactNode;
}

export const QueuePanel = ({ list, playId, onPlay, onNext, onRemove, onClear, note }: QueuePanelProps) => {
  if (!list.length) {
    return <div className="lyric-note">{note ?? "队列已清空。从音乐内容中添加歌曲。"}</div>;
  }
  const currentIndex = Math.max(
    0,
    list.findIndex(item => item.id === playId),
  );
  const current = list[currentIndex];
  const upcoming = list.slice(currentIndex + 1);

  const row = (item: PlayData, isCurrent: boolean) => (
    <div className={`qrow ${isCurrent ? "is-current" : ""}`} key={item.id} data-preview={item.id}>
      <button
        type="button"
        className="qrow-play"
        aria-label={`播放 ${item.pageTitle || item.title}`}
        onClick={() => onPlay(item)}
      >
        <StageCover
          src={item.pageCover || item.cover}
          alt={item.pageTitle || item.title}
          hue={(item.title.length * 37) % 360}
        />
      </button>
      <button type="button" className="qrow-main" onClick={() => onPlay(item)}>
        <span className="qrow-t">{item.pageTitle || item.title}</span>
        <span className="qrow-s">{item.source === "local" ? "本地文件" : item.ownerName || "未知创作者"}</span>
      </button>
      {!isCurrent && <StageIconButton icon="next" label="下一首播放" size={15} onClick={() => onNext(item)} />}
      <StageIconButton
        icon="close"
        label={`移除 ${item.pageTitle || item.title}`}
        size={15}
        onClick={() => onRemove(item.id)}
      />
    </div>
  );

  return (
    <>
      <div className="panel-head">
        <span>正在播放</span>
      </div>
      {current && row(current, true)}
      <div className="panel-head queue-head">
        <span>接下来播放 · {upcoming.length}</span>
        <span className="sp" />
        <button type="button" className="link" onClick={onClear}>
          清空
        </button>
      </div>
      {upcoming.length ? (
        upcoming.map(item => row(item, false))
      ) : (
        <div className="lyric-note">队列里没有下一首了。</div>
      )}
    </>
  );
};
