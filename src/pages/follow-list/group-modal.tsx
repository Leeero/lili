import { useEffect, useState } from "react";

import { addToast } from "@heroui/react";

import { createRelationTag, type RelationTag, updateRelationTag } from "@/service/relation-tag";
import { StageModal } from "@/ui/stage/overlay";
import { StageButton, StageField } from "@/ui/stage/primitives";

interface Props {
  isOpen: boolean;
  onOpenChange: () => void;
  onClose: () => void;
  mode: "create" | "rename";
  tag: RelationTag | null;
  onSuccess: () => void;
}

const GroupModal = ({ isOpen, onClose, mode, tag, onSuccess }: Props) => {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(mode === "rename" && tag ? tag.name : "");
  }, [isOpen, mode, tag]);

  const save = async () => {
    if (!name.trim()) {
      addToast({ title: "请输入分组名称", color: "danger" });
      return;
    }
    try {
      setLoading(true);
      const res =
        mode === "create"
          ? await createRelationTag({ tag: name.trim() })
          : await updateRelationTag({ tagid: tag!.tagid, name: name.trim() });
      if (res.code === 0) {
        addToast({ title: mode === "create" ? "创建分组成功" : "修改分组名称成功", color: "success" });
        onClose();
        onSuccess();
      } else {
        addToast({ title: res.message || "保存分组失败", color: "danger" });
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <StageModal
      title={mode === "create" ? "创建分组" : "修改分组名称"}
      onClose={onClose}
      actions={
        <>
          <StageButton variant="ghost" onClick={onClose}>
            取消
          </StageButton>
          <StageButton variant="lamp" disabled={loading} onClick={() => void save()}>
            {loading ? "保存中…" : mode === "create" ? "创建" : "保存"}
          </StageButton>
        </>
      }
    >
      <StageField
        value={name}
        placeholder="请输入分组名称"
        aria-label="分组名称"
        onChange={event => setName(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter") void save();
        }}
      />
    </StageModal>
  );
};

export default GroupModal;
