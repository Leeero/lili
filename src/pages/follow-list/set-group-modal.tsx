import { useEffect, useState } from "react";

import { addToast } from "@heroui/react";

import type { RelationListItem } from "@/service/relation-followings";
import type { RelationTag, RelationTagUser } from "@/service/relation-tag";

import { relationTagAddUsers } from "@/service/relation-tag";
import { StageIcon } from "@/ui/stage/icons";
import { StageModal } from "@/ui/stage/overlay";
import { StageButton } from "@/ui/stage/primitives";

interface Props {
  isOpen: boolean;
  onOpenChange: () => void;
  onClose: () => void;
  user: RelationListItem | RelationTagUser | null;
  tags: RelationTag[];
  onSuccess: () => void;
}

const SetGroupModal = ({ isOpen, onClose, user, tags, onSuccess }: Props) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && user) setSelected(user.tag ? user.tag.map(String) : []);
  }, [isOpen, user]);

  const save = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const res = await relationTagAddUsers({ fids: user.mid.toString(), tagids: selected.join(",") });
      if (res.code === 0) {
        addToast({ title: "设置分组成功", color: "success" });
        onSuccess();
        onClose();
      } else {
        addToast({ title: res.message || "设置分组失败", color: "danger" });
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <StageModal
      title="设置分组"
      desc={user ? `为「${user.uname}」选择分组。` : undefined}
      onClose={onClose}
      actions={
        <>
          <StageButton variant="ghost" onClick={onClose}>
            取消
          </StageButton>
          <StageButton variant="lamp" disabled={loading} onClick={() => void save()}>
            {loading ? "保存中…" : "保存"}
          </StageButton>
        </>
      }
    >
      <div className="fav-pick" role="group" aria-label="分组列表">
        {tags.map(tag => {
          const checked = selected.includes(String(tag.tagid));
          return (
            <button
              type="button"
              key={tag.tagid}
              className="fav-item"
              role="checkbox"
              aria-checked={checked}
              onClick={() =>
                setSelected(current =>
                  current.includes(String(tag.tagid))
                    ? current.filter(id => id !== String(tag.tagid))
                    : [...current, String(tag.tagid)],
                )
              }
            >
              <span className="box">
                <StageIcon name="check" size={12} />
              </span>
              <span className="n">{tag.name}</span>
              <span className="sec-count">{tag.count ?? 0} 位</span>
            </button>
          );
        })}
        {!tags.length && <div className="lyric-note">还没有分组，先创建一个。</div>}
      </div>
    </StageModal>
  );
};

export default SetGroupModal;
