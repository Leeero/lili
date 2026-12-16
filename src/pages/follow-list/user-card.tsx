import { useNavigate } from "react-router";

import { addToast } from "@heroui/react";

import type { RelationListItem } from "@/service/relation-followings";
import type { RelationTagUser } from "@/service/relation-tag";

import { formatUrlProtocol } from "@/common/utils/url";
import { hueFromString } from "@/features/stage/hue";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { UserRelationAction, postRelationModify } from "@/service/relation-modify";
import { useModalStore } from "@/store/modal";
import { StageAvatar } from "@/ui/stage/cover";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageIconButton, StageTag } from "@/ui/stage/primitives";

interface Props {
  u: RelationListItem | RelationTagUser;
  groupLabel?: string;
  refresh: () => void;
  onSetGroup: (u: RelationListItem | RelationTagUser) => void;
}

const getAvatarUrl = (face?: string) => {
  const url = formatUrlProtocol(face);
  if (!url) return undefined;
  return url.includes("@") || !url.includes("/bfs/") ? url : `${url}@160w_160h_1c_1s.webp`;
};

const UserCard = ({ u, groupLabel, refresh, onSetGroup }: Props) => {
  const navigate = useNavigate();
  const onOpenConfirmModal = useModalStore(state => state.onOpenConfirmModal);
  const { menu, open, close } = useStageMenu();

  const handleUnfollow = () => {
    onOpenConfirmModal({
      title: `取消关注 ${u.uname}`,
      type: "danger",
      confirmText: "取消关注",
      onConfirm: async () => {
        const res = await postRelationModify({ fid: u.mid, act: UserRelationAction.Unfollow });
        if (res?.code !== 0) {
          addToast({ title: "取消关注失败", color: "danger" });
          return false;
        }
        addToast({ title: "取消关注成功", color: "success" });
        refresh();
        return true;
      },
    });
  };

  const items: StageMenuEntry[] = [
    { key: "group", label: "设置分组", icon: "users", onSelect: () => (close(), onSetGroup(u)) },
    { key: "unfollow", label: "取消关注", icon: "logout", danger: true, onSelect: () => (close(), handleUnfollow()) },
  ];

  return (
    <div className="creator-card">
      <StageAvatar name={u.uname} src={getAvatarUrl(u.face)} hue={hueFromString(String(u.mid))} size={44} />
      <div style={{ minWidth: 0 }}>
        <div className="n">
          <button
            type="button"
            className="link"
            style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
            onClick={() => navigate(`/user/${u.mid}`)}
          >
            {u.uname}
          </button>
          {u.official_verify?.type === 0 && <StageTag>{u.official_verify.desc || "个人认证"}</StageTag>}
          {u.official_verify?.type === 1 && <StageTag>{u.official_verify.desc || "机构认证"}</StageTag>}
        </div>
        <div className="s">{u.sign || groupLabel || "已关注"}</div>
      </div>
      <div className="creator-card-actions">
        <StageButton size="sm" variant="ghost" onClick={handleUnfollow}>
          已关注
        </StageButton>
        <StageIconButton icon="more" label={`更多操作：${u.uname}`} onClick={event => open(String(u.mid), event)} />
      </div>
      {menu?.kind === String(u.mid) && (
        <StageMenu
          items={items}
          label={u.uname}
          style={{ position: "fixed", left: Math.max(8, menu.x), top: Math.max(8, menu.y - 40) }}
        />
      )}
    </div>
  );
};

export default UserCard;
