import React, { useEffect, useRef, useState } from "react";

import { addToast } from "@heroui/react";
import { useRequest } from "ahooks";

import { getFavFolderCreatedListAll } from "@/service/fav-folder-created-list-all";
import { postFavFolderDeal } from "@/service/fav-folder-deal";
import { getAudioCreatedFavList } from "@/service/medialist-gateway-base-created";
import { postCollResourceDeal } from "@/service/medialist-gateway-coll-resource-deal";
import { useModalStore } from "@/store/modal";
import { useMusicFavStore } from "@/store/music-fav";
import { usePlayList } from "@/store/play-list";
import { useUser } from "@/store/user";
import { StageIcon } from "@/ui/stage/icons";
import { StageModal } from "@/ui/stage/overlay";
import { StageButton } from "@/ui/stage/primitives";

const hasSameIds = (arr1: number[], arr2: number[]) => {
  if (arr1.length !== arr2.length) return false;
  const set2 = new Set(arr2);
  return arr1.every(item => set2.has(item));
};

const FavoritesSelectModal = () => {
  const user = useUser(state => state.user);
  const open = useModalStore(state => state.isFavSelectModalOpen);
  const onOpenChange = useModalStore(state => state.onFavSelectModalOpenChange);
  const data = useModalStore(state => state.favSelectModalData);
  const { rid, type = 2, title, onSuccess } = data || {};

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const previous = useRef<number[]>([]);

  useEffect(() => {
    if (!open) {
      setSelectedIds([]);
      previous.current = [];
    }
  }, [open]);

  const { data: folders = [] } = useRequest(
    async () => {
      if (!rid) return [];
      let list: any[] = [];
      if (type === 12) {
        const res = await getAudioCreatedFavList({
          rid: Number(rid),
          type: 12,
          up_mid: user?.mid as number,
          pn: 1,
          ps: 100,
        });
        list = res?.data?.list || [];
      } else {
        const res = await getFavFolderCreatedListAll({ rid: Number(rid), type, up_mid: user?.mid as number });
        list = res?.data?.list || [];
      }
      const selected = list.filter(item => item.fav_state === 1);
      previous.current = selected.map(item => item.id);
      setSelectedIds(previous.current);
      return list;
    },
    { ready: Boolean(open && user?.mid && rid), refreshDeps: [open, rid] },
  );

  const toggle = (id: number) =>
    setSelectedIds(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));

  const confirm = async () => {
    if (!rid) return;
    const oldIds = folders.filter(item => item.fav_state === 1).map(item => item.id);
    const delMediaIds = oldIds.filter(id => !selectedIds.includes(id)).join(",");
    const addMediaIds = selectedIds.filter(id => !oldIds.includes(id)).join(",");
    try {
      setSubmitting(true);
      const res =
        type === 12
          ? await postCollResourceDeal({ rid, type: 12, add_media_ids: addMediaIds, del_media_ids: delMediaIds })
          : await postFavFolderDeal({
              rid,
              add_media_ids: addMediaIds,
              del_media_ids: delMediaIds,
              type,
              platform: "web",
              ga: 1,
              gaia_source: "web_normal",
            });
      if (res.code === 0) {
        onOpenChange(false);
        addToast({
          title:
            oldIds.length === 0 && selectedIds.length
              ? "已添加到收藏夹"
              : selectedIds.length
                ? "修改成功"
                : "已从收藏夹中移除",
          color: "success",
        });
        const playItem = usePlayList.getState().getPlayItem();
        if (
          (playItem?.type === "audio" && String(playItem?.sid) === String(rid)) ||
          (playItem?.type === "mv" && String(playItem?.aid) === String(rid))
        ) {
          useMusicFavStore.getState().refreshIsFav();
        }
        onSuccess?.(selectedIds);
      } else {
        addToast({ title: res.message, color: "danger" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <StageModal
      title={title || "选择收藏夹"}
      desc="勾选要保存到的收藏夹，取消勾选会从对应收藏夹移除。"
      onClose={() => onOpenChange(false)}
      actions={
        <>
          <StageButton variant="ghost" disabled={submitting} onClick={() => onOpenChange(false)}>
            取消
          </StageButton>
          <StageButton
            variant="lamp"
            disabled={submitting || hasSameIds(selectedIds, previous.current)}
            onClick={() => void confirm()}
          >
            确认
          </StageButton>
        </>
      }
    >
      <div className="fav-pick" role="group" aria-label="收藏夹列表">
        {folders.map(item => {
          const checked = selectedIds.includes(item.id);
          return (
            <button
              type="button"
              key={item.id}
              className="fav-item"
              role="checkbox"
              aria-checked={checked}
              onClick={() => toggle(item.id)}
            >
              <span className="box">
                <StageIcon name="check" size={12} />
              </span>
              <span className="n">{item.title}</span>
              <span className="sec-count">{item.media_count ?? 0} 个内容</span>
            </button>
          );
        })}
        {!folders.length && <div className="lyric-note">还没有可用的收藏夹。</div>}
      </div>
    </StageModal>
  );
};

export default FavoritesSelectModal;
