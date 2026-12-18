import { useCallback, useEffect, useRef, useState } from "react";

import { addToast, useDisclosure } from "@heroui/react";

import type { RelationListItem } from "@/service/relation-followings";
import type { RelationTag, RelationTagUser } from "@/service/relation-tag";

import { isSessionExpiredCode } from "@/common/utils/session";
import { useStageMenu } from "@/layout/stage/use-stage-menu";
import { getRelationFollowings } from "@/service/relation-followings";
import { deleteRelationTag, getRelationTag, getRelationTags, searchFollowings } from "@/service/relation-tag";
import { useModalStore } from "@/store/modal";
import { useUser } from "@/store/user";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageMenu, type StageMenuEntry } from "@/ui/stage/overlay";
import { StageButton, StageChip, StageField, StageIconButton } from "@/ui/stage/primitives";

import GroupModal from "./group-modal";
import SetGroupModal from "./set-group-modal";
import UserCard from "./user-card";

const PAGE_SIZE = 20;

const FollowList = ({
  onTotalChange,
  onExpired,
}: {
  onTotalChange?: (total: number) => void;
  onExpired?: () => void;
}) => {
  const user = useUser(state => state.user);
  const onOpenConfirmModal = useModalStore(state => state.onOpenConfirmModal);
  const { menu, open, close } = useStageMenu();
  const loadingMoreRef = useRef(false);

  const [list, setList] = useState<(RelationListItem | RelationTagUser)[]>([]);
  const [tags, setTags] = useState<RelationTag[]>([]);
  const [allCount, setAllCount] = useState(0);
  const [activeTab, setActiveTab] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [inputValue, setInputValue] = useState("");

  const { isOpen, onOpen, onOpenChange, onClose } = useDisclosure();
  const [modalMode, setModalMode] = useState<"create" | "rename">("create");
  const [currentTag, setCurrentTag] = useState<RelationTag | null>(null);
  const groupModal = useDisclosure();
  const [currentUser, setCurrentUser] = useState<RelationListItem | RelationTagUser | null>(null);

  const activeTag = tags.find(tag => String(tag.tagid) === activeTab) ?? null;

  const fetchTags = useCallback(async () => {
    const res = await getRelationTags();
    if (res.code === 0) setTags(res.data);
  }, []);

  useEffect(() => {
    if (user?.mid) void fetchTags();
  }, [fetchTags, user?.mid]);

  const fetchData = useCallback(
    async (nextPage = 1) => {
      if (!user?.mid) return;
      let nextList: (RelationListItem | RelationTagUser)[] = [];
      let total = 0;
      let failed = false;

      if (activeTab === "all") {
        const res = searchKeyword
          ? await searchFollowings({ vmid: user.mid, pn: nextPage, ps: PAGE_SIZE, name: searchKeyword })
          : await getRelationFollowings({ vmid: user.mid, pn: nextPage, ps: PAGE_SIZE });
        if (isSessionExpiredCode(res.code)) {
          onExpired?.();
          return;
        }
        if (res.code === 0) {
          if (!searchKeyword) {
            setAllCount(res.data.total);
            onTotalChange?.(res.data.total);
          }
          total = res.data.total ?? 0;
          nextList = res.data.list ?? [];
        } else failed = true;
      } else {
        const res = await getRelationTag({ tagid: Number(activeTab), pn: nextPage, ps: PAGE_SIZE });
        if (isSessionExpiredCode(res.code)) {
          onExpired?.();
          return;
        }
        if (res.code === 0) {
          nextList = res.data ?? [];
          total = tags.find(tag => tag.tagid === Number(activeTab))?.count ?? 0;
        } else failed = true;
      }

      if (failed) {
        if (nextPage === 1) {
          setList([]);
          setLoadError(true);
        } else setLoadMoreError(true);
        setHasMore(nextPage > 1);
        return;
      }

      setLoadError(false);
      setLoadMoreError(false);
      setList(previous => {
        const combined = nextPage === 1 ? nextList : [...previous, ...nextList];
        setHasMore(combined.length < total);
        return combined;
      });
      setPage(nextPage);
    },
    [activeTab, onExpired, onTotalChange, searchKeyword, tags, user?.mid],
  );

  const init = useCallback(async () => {
    setLoading(true);
    try {
      await fetchData(1);
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    if (!user?.mid) return;
    setList([]);
    setPage(1);
    setHasMore(true);
    setLoadError(false);
    setLoadMoreError(false);
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.mid, activeTab, searchKeyword]);

  const loadMore = async () => {
    if (loading || loadingMoreRef.current || !hasMore || loadMoreError) return;
    loadingMoreRef.current = true;
    setLoading(true);
    try {
      await fetchData(page + 1);
    } finally {
      loadingMoreRef.current = false;
      setLoading(false);
    }
  };

  const groupLabel = (item: RelationListItem | RelationTagUser) => {
    const ids = Array.isArray(item.tag) ? item.tag : [];
    const names = ids.map(id => tags.find(tag => tag.tagid === id)?.name).filter(Boolean);
    return names.length ? names.join(" · ") : (activeTag?.name ?? "已关注");
  };

  const tagMenuItems: StageMenuEntry[] = currentTag
    ? [
        {
          key: "rename",
          label: "修改分组名称",
          icon: "settings",
          onSelect: () => (close(), setModalMode("rename"), onOpen()),
        },
        {
          key: "delete",
          label: "删除分组",
          icon: "trash",
          danger: true,
          onSelect: () => {
            close();
            onOpenConfirmModal({
              title: `删除分组${currentTag.name}`,
              type: "danger",
              confirmText: "删除",
              onConfirm: async () => {
                const res = await deleteRelationTag({ tagid: currentTag.tagid });
                if (res.code === 0) {
                  addToast({ title: "删除分组成功", color: "success" });
                  if (activeTab === String(currentTag.tagid)) setActiveTab("all");
                  void fetchTags();
                  return true;
                }
                addToast({ title: res.message || "删除分组失败", color: "danger" });
                return false;
              },
            });
          },
        },
      ]
    : [];

  const emptyTitle = searchKeyword
    ? "没有找到相关关注"
    : activeTab !== "all"
      ? "这个分组还没有成员"
      : "还没有关注任何人";
  const emptyDesc = searchKeyword
    ? "换个关键词，或切回全部关注再试。"
    : activeTab !== "all"
      ? "在关注的人里设置分组后，成员会出现在这里。"
      : "在 B 站关注创作者后，会同步到这里。";

  return (
    <>
      <div className="follow-stage">
        {(!loading || list.length > 0) && (
          <div className="page-tools">
            <div className="chips">
              <StageChip
                label="全部关注"
                active={activeTab === "all"}
                count={allCount}
                onClick={() => setActiveTab("all")}
              />
              {tags
                .filter(tag => tag.tagid > 0)
                .map(tag => (
                  <span key={tag.tagid} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                    <StageChip
                      label={tag.name}
                      active={activeTab === String(tag.tagid)}
                      count={tag.count}
                      onClick={() => setActiveTab(String(tag.tagid))}
                    />
                    {tag.tagid > 0 && (
                      <StageIconButton
                        icon="more"
                        label={`分组操作：${tag.name}`}
                        onClick={event => {
                          setCurrentTag(tag);
                          open(String(tag.tagid), event);
                        }}
                      />
                    )}
                  </span>
                ))}
              <StageIconButton
                icon="plus"
                label="创建分组"
                onClick={() => {
                  setModalMode("create");
                  setCurrentTag(null);
                  onOpen();
                }}
              />
            </div>
            <span className="sp" />
            <StageField
              type="search"
              value={inputValue}
              placeholder="搜索关注"
              aria-label="搜索关注"
              disabled={activeTab !== "all"}
              style={{ width: 220 }}
              onChange={event => setInputValue(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Enter") setSearchKeyword(inputValue);
              }}
            />
          </div>
        )}

        {loading && !list.length ? (
          <StageSkeleton kind="tiles" />
        ) : loadError ? (
          <StageState
            kind="error"
            title="关注列表加载失败"
            desc="可能是网络波动或接口限流，稍后重试看看。"
            actions={
              <StageButton variant="lamp" icon="refresh" onClick={() => void init()}>
                重新加载
              </StageButton>
            }
          />
        ) : !loading && !list.length ? (
          <StageState kind="empty" icon="users" title={emptyTitle} desc={emptyDesc} />
        ) : (
          <>
            <div className="creator-grid">
              {list.map(item => (
                <UserCard
                  key={item.mid}
                  u={item}
                  groupLabel={groupLabel(item)}
                  refresh={() => void init()}
                  onSetGroup={target => {
                    setCurrentUser(target);
                    groupModal.onOpen();
                  }}
                />
              ))}
            </div>
            {loadMoreError && (
              <div className="load-more" role="alert">
                <span className="sec-count">加载更多失败</span>
                <StageButton
                  size="sm"
                  onClick={() => {
                    setLoadMoreError(false);
                    void loadMore();
                  }}
                >
                  重试
                </StageButton>
              </div>
            )}
            {hasMore && !loadMoreError && (
              <div className="load-more">
                <StageButton disabled={loading} onClick={() => void loadMore()}>
                  {loading ? "加载中…" : "加载更多"}
                </StageButton>
              </div>
            )}
          </>
        )}
      </div>

      {menu && currentTag && menu.kind === String(currentTag.tagid) && (
        <StageMenu
          items={tagMenuItems}
          label={`分组：${currentTag.name}`}
          style={{ position: "fixed", left: Math.max(8, menu.x), top: Math.max(8, menu.y - 40) }}
        />
      )}

      <GroupModal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        onClose={onClose}
        mode={modalMode}
        tag={currentTag}
        onSuccess={() => void fetchTags()}
      />
      <SetGroupModal
        isOpen={groupModal.isOpen}
        onOpenChange={groupModal.onOpenChange}
        onClose={groupModal.onClose}
        user={currentUser}
        tags={tags}
        onSuccess={() => void init()}
      />
    </>
  );
};

export default FollowList;
