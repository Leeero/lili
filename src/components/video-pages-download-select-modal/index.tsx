import { useState } from "react";

import { addToast } from "@heroui/react";
import { useRequest } from "ahooks";
import { useShallow } from "zustand/react/shallow";

import { getPlayerPagelist } from "@/service/player-pagelist";
import { useModalStore } from "@/store/modal";
import { StageIcon } from "@/ui/stage/icons";
import { StageModal } from "@/ui/stage/overlay";
import { StageButton } from "@/ui/stage/primitives";

const VideoPagesDownloadSelectModal = () => {
  const { isVideoPageDownloadModalOpen, onVideoPageDownloadModalOpenChange, videoPageDownloadModalData } =
    useModalStore(
      useShallow(state => ({
        isVideoPageDownloadModalOpen: state.isVideoPageDownloadModalOpen,
        onVideoPageDownloadModalOpenChange: state.onVideoPageDownloadModalOpenChange,
        videoPageDownloadModalData: state.videoPageDownloadModalData,
      })),
    );
  const { outputFileType, title, cover, bvid } = videoPageDownloadModalData || {};
  const [selectedCids, setSelectedCids] = useState<string[]>([]);

  const { data = [], loading } = useRequest(
    async () => {
      if (!bvid) return [];
      const res = await getPlayerPagelist({ bvid });
      if (res?.data?.length > 1) {
        setSelectedCids(res.data.map(item => String(item.cid)));
      } else if (res?.data?.[0]?.cid) {
        await window.electron.addMediaDownloadTask({
          outputFileType: outputFileType!,
          cover,
          title: title!,
          bvid,
          cid: String(res.data[0].cid),
        });
        onVideoPageDownloadModalOpenChange(false);
        addToast({ title: "已添加到下载队列", color: "success" });
      }
      return res?.data || [];
    },
    { ready: Boolean(isVideoPageDownloadModalOpen && bvid), refreshDeps: [bvid] },
  );

  const downloadSelected = async () => {
    await window.electron.addMediaDownloadTaskList(
      data
        .filter(item => selectedCids.includes(String(item.cid)))
        .map(item => ({
          outputFileType: outputFileType!,
          title: item.part || title!,
          bvid: bvid!,
          cover: item.first_frame || cover,
          cid: String(item.cid),
        })),
    );
    onVideoPageDownloadModalOpenChange(false);
    addToast({ title: "已添加到下载队列", color: "success" });
  };

  if (!isVideoPageDownloadModalOpen) return null;

  return (
    <StageModal
      title="选择分集"
      desc={title ? `「${title}」包含多个分P，选择要下载的分集。` : "选择要下载的分集。"}
      onClose={() => onVideoPageDownloadModalOpenChange(false)}
      actions={
        <>
          <StageButton variant="ghost" onClick={() => onVideoPageDownloadModalOpenChange(false)}>
            取消
          </StageButton>
          <StageButton
            variant="lamp"
            icon="download"
            disabled={!selectedCids.length}
            onClick={() => void downloadSelected()}
          >
            下载
          </StageButton>
        </>
      }
    >
      {loading ? (
        <div className="lyric-note">获取分集信息中…</div>
      ) : (
        <>
          <div className="fav-pick" role="group" aria-label="分集列表">
            {data.map(item => {
              const checked = selectedCids.includes(String(item.cid));
              return (
                <button
                  type="button"
                  key={item.cid}
                  className="fav-item"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() =>
                    setSelectedCids(current =>
                      current.includes(String(item.cid))
                        ? current.filter(cid => cid !== String(item.cid))
                        : [...current, String(item.cid)],
                    )
                  }
                >
                  <span className="box">
                    <StageIcon name="check" size={12} />
                  </span>
                  <span className="n">{item.part}</span>
                </button>
              );
            })}
          </div>
          <div className="page-actions" style={{ marginTop: 10 }}>
            <StageButton
              size="sm"
              variant="ghost"
              onClick={() =>
                setSelectedCids(selectedCids.length === data.length ? [] : data.map(item => String(item.cid)))
              }
            >
              {selectedCids.length === data.length ? "取消全选" : "全选"}
            </StageButton>
          </div>
        </>
      )}
    </StageModal>
  );
};

export default VideoPagesDownloadSelectModal;
