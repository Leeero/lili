import { useCallback, useEffect, useRef, useState } from "react";

import { formatUrlProtocol } from "@/common/utils/url";
import { getRelationFollowings } from "@/service/relation-followings";
import { useUser } from "@/store/user";
import { StageAvatar } from "@/ui/stage/cover";
import { StageButton, StageChip } from "@/ui/stage/primitives";

interface AuthorListProps {
  selectedAuthorMid: number | null;
  onSelect: (mid: number | null) => void;
}

interface AuthorItem {
  mid: number;
  face: string;
  name: string;
}

const AuthorList = ({ selectedAuthorMid, onSelect }: AuthorListProps) => {
  const user = useUser(state => state.user);
  const barRef = useRef<HTMLDivElement>(null);
  const [list, setList] = useState<AuthorItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);

  const fetchFollowings = useCallback(
    async (pageIndex = 1) => {
      if (!user?.mid || loadingRef.current) return;
      loadingRef.current = true;
      setLoading(true);
      setError(null);
      try {
        const res = await getRelationFollowings({ vmid: user.mid, pn: pageIndex, ps: 20, order_type: "attention" });
        if (res.code === 0) {
          const next = (res.data.list || []).map(item => ({ mid: item.mid, face: item.face, name: item.uname }));
          setList(previous => {
            const combined = pageIndex === 1 ? next : [...previous, ...next];
            setHasMore(combined.length < (res.data.total || 0));
            return combined;
          });
          setPage(pageIndex);
        } else setError(res.message || "无法加载关注列表");
      } catch {
        setError("无法加载关注列表");
      } finally {
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [user?.mid],
  );

  useEffect(() => {
    setList([]);
    setPage(1);
    setHasMore(true);
    if (user?.mid) void fetchFollowings(1);
  }, [fetchFollowings, user?.mid]);

  const handleScroll = () => {
    const element = barRef.current;
    if (!element || loading || !hasMore || error) return;
    if (element.scrollWidth - element.scrollLeft - element.clientWidth < 160) void fetchFollowings(page + 1);
  };

  return (
    <div className="author-bar" ref={barRef} onScroll={handleScroll} role="group" aria-label="动态作者">
      <StageChip label="全部" active={selectedAuthorMid === null} onClick={() => onSelect(null)} />
      {list.map(author => (
        <button
          key={author.mid}
          type="button"
          className="author-chip"
          aria-pressed={selectedAuthorMid === author.mid}
          title={author.name}
          onClick={() => onSelect(author.mid)}
        >
          <StageAvatar
            name={author.name}
            src={formatUrlProtocol(author.face)}
            hue={(author.mid * 37) % 360}
            size={24}
          />
          <span>{author.name}</span>
        </button>
      ))}
      {loading && <span className="sec-count">加载中…</span>}
      {!loading && error && (
        <StageButton size="sm" variant="ghost" onClick={() => void fetchFollowings(page)}>
          重试
        </StageButton>
      )}
    </div>
  );
};

export default AuthorList;
