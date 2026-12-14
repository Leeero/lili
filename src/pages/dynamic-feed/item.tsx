import { useState } from "react";
import { useNavigate } from "react-router";

import { addToast } from "@heroui/react";
import moment from "moment";

import type { WebDynamicItem } from "@/service/web-dynamic";

import { hueFromString } from "@/features/stage/hue";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { postDynamicFeedThumb } from "@/service/web-dynamic-feed-thumb";
import { useMusicFavStore } from "@/store/music-fav";
import { usePlayList } from "@/store/play-list";
import { StageAvatar, StageCover } from "@/ui/stage/cover";
import { formatCount } from "@/ui/stage/format";
import { StageIcon } from "@/ui/stage/icons";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageTag } from "@/ui/stage/primitives";

interface DynamicItemProps {
  item: WebDynamicItem;
  className?: string;
}

const DynamicItem = ({ item, className }: DynamicItemProps) => {
  const navigate = useNavigate();
  const author = item.modules.module_author;
  const dynamic = item.modules.module_dynamic;
  const stat = item.modules.module_stat;
  const archive = dynamic.major?.archive;
  const { menu, open, close } = useStageMenu();
  const [liked, setLiked] = useState(() => stat?.like?.status === true);
  const [likeCount, setLikeCount] = useState(() => stat?.like?.count || 0);

  const text = dynamic.desc?.text || dynamic.major?.opus?.summary?.text || "";
  const time = author.pub_time || moment(author.pub_ts * 1000).fromNow();

  const download = async (type: "audio" | "video") => {
    close();
    if (!archive) return;
    await window.electron.addMediaDownloadTask({
      outputFileType: type,
      title: archive.title,
      cover: archive.cover,
      bvid: archive.bvid,
    });
    addToast({ title: "已添加到下载队列", color: "success" });
  };

  const thumb = async () => {
    const previous = liked;
    const previousCount = likeCount;
    setLiked(!previous);
    setLikeCount(count => count + (previous ? -1 : 1));
    const playItem = usePlayList.getState().getPlayItem();
    if (playItem?.bvid && archive?.bvid && playItem.bvid === archive.bvid) {
      useMusicFavStore.getState().setIsThumb(!previous);
    }
    try {
      await postDynamicFeedThumb({ dyn_id_str: item.id_str, up: previous ? 2 : 1 });
    } catch {
      setLiked(previous);
      setLikeCount(previousCount);
      addToast({ title: "点赞失败，请稍后重试", color: "danger" });
    }
  };

  const items: StageMenuEntry[] = [
    ...(archive
      ? [
          {
            key: "next",
            label: "下一首播放",
            icon: "next",
            onSelect: () => {
              close();
              usePlayList.getState().addToNext({
                type: "mv",
                bvid: archive.bvid,
                title: archive.title,
                cover: archive.cover,
                ownerName: author.name,
                ownerMid: author.mid,
              });
              addToast({ title: "已添加到下一首播放", color: "success" });
            },
          } as const,
          { key: "audio", label: "下载音频", icon: "download", onSelect: () => void download("audio") } as const,
          { key: "video", label: "下载视频", icon: "video", onSelect: () => void download("video") } as const,
        ]
      : []),
  ];

  return (
    <article className={`feed-item ${className ?? ""}`}>
      <header className="feed-head">
        <button type="button" className="feed-author" onClick={() => navigate(`/user/${author.mid}`)}>
          <StageAvatar name={author.name} src={author.face} hue={hueFromString(String(author.mid))} size={36} />
          <span>
            <strong>{author.name}</strong>
            <small>
              {time}
              {author.pub_action ? ` · ${author.pub_action}` : ""}
            </small>
          </span>
        </button>
        <div className="feed-actions">
          <button type="button" className="link" aria-pressed={liked} onClick={() => void thumb()}>
            <StageIcon name="thumb" size={16} />
            {likeCount > 0 ? formatCount(likeCount) : "点赞"}
          </button>
          <button type="button" className="link" onClick={event => open("more", event)} aria-label="更多">
            <StageIcon name="more" size={16} />
          </button>
        </div>
      </header>

      {text && <p className="feed-text">{text}</p>}

      {archive && (
        <button
          type="button"
          className="feed-card"
          onClick={() =>
            void usePlayList.getState().play({
              type: "mv",
              bvid: archive.bvid,
              title: archive.title,
              cover: archive.cover,
              ownerName: author.name,
              ownerMid: author.mid,
            })
          }
        >
          <StageCover src={archive.cover} alt={archive.title} hue={hueFromString(archive.bvid)} />
          <span className="feed-card-copy">
            <strong>{archive.title}</strong>
            <small>{archive.desc || "B站音乐视频"}</small>
          </span>
          <StageTag>{archive.duration_text || "视频"}</StageTag>
        </button>
      )}

      {menu?.kind === "more" && (
        <StageMenu
          items={items}
          label="动态"
          style={{ position: "fixed", left: Math.max(8, menu.x), top: Math.max(8, menu.y - 40) }}
        />
      )}
    </article>
  );
};

export default DynamicItem;
