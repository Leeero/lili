import { useCallback, useEffect, useState } from "react";

import { getWebDynamicFeedAll, getWebDynamicFeedSpace, type WebDynamicItem } from "@/service/web-dynamic";
import { StageSkeleton, StageState } from "@/ui/stage/display";
import { StageButton } from "@/ui/stage/primitives";

import AuthorList from "./author-list";
import DynamicItem from "./item";

const DynamicFeedPage = () => {
  const [items, setItems] = useState<WebDynamicItem[]>([]);
  const [offset, setOffset] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authorMid, setAuthorMid] = useState<number | null>(null);
  const [initialized, setInitialized] = useState(false);

  const fetchData = useCallback(async (currentOffset = "", hostMid: number | null = null) => {
    setLoading(true);
    setError(null);
    try {
      const res = hostMid
        ? await getWebDynamicFeedSpace({ host_mid: hostMid, offset: currentOffset, type: "video", platform: "web" })
        : await getWebDynamicFeedAll({ type: "video", offset: currentOffset, platform: "web" });
      if (res.code === 0) {
        setItems(previous => (currentOffset === "" ? res.data.items : [...previous, ...res.data.items]));
        setOffset(res.data.offset);
        setHasMore(res.data.has_more);
      } else setError(res.message || "无法加载动态");
    } catch {
      setError("无法获取动态数据");
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, []);

  useEffect(() => {
    void fetchData("", null);
  }, [fetchData]);

  const selectAuthor = (mid: number | null) => {
    const next = mid === null ? null : authorMid === mid ? null : mid;
    setAuthorMid(next);
    setOffset("");
    setHasMore(true);
    setItems([]);
    setError(null);
    setInitialized(false);
    void fetchData("", next);
  };

  return (
    <div className="feed-stage">
      <AuthorList selectedAuthorMid={authorMid} onSelect={selectAuthor} />
      {loading && !items.length ? (
        <StageSkeleton rows={4} />
      ) : error ? (
        <StageState
          kind="error"
          title="动态加载失败"
          desc={error}
          actions={
            <StageButton variant="lamp" icon="refresh" onClick={() => void fetchData(offset, authorMid)}>
              重试
            </StageButton>
          }
        />
      ) : initialized && !items.length ? (
        <StageState kind="empty" icon="bell" title="暂无动态" desc="关注的创作者最近没有发布视频动态。" />
      ) : (
        <>
          {items.map((item, index) => (
            <DynamicItem key={`${item.id_str}-${index}`} item={item} />
          ))}
          {hasMore ? (
            <div className="load-more">
              <StageButton disabled={loading} onClick={() => void fetchData(offset, authorMid)}>
                {loading ? "加载中…" : "加载更多"}
              </StageButton>
            </div>
          ) : (
            <p className="sec-count" style={{ marginTop: 16, textAlign: "center" }}>
              已显示全部动态
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default DynamicFeedPage;
