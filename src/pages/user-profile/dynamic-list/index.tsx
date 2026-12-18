import React, { useRef, useState, useCallback, useEffect } from "react";

import { useInViewport, useMount } from "ahooks";

import { DynamicType } from "@/common/constants/feed";
import { getWebDynamicFeedSpace, type WebDynamicItem } from "@/service/web-dynamic";
import { StageSkeleton, StageState } from "@/ui/stage/display";

import DynamicItem from "./item";

interface DynamicListProps {
  mid: number;
  getScrollElement: () => HTMLElement | null;
}

const DynamicList: React.FC<DynamicListProps> = ({ mid, getScrollElement }) => {
  const [items, setItems] = useState<WebDynamicItem[]>([]);
  const [offset, setOffset] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const isLoadingRef = useRef(false);
  const [hasMore, setHasMore] = useState(true);
  const [initialized, setInitialized] = useState(false);

  // Sentinel for infinite scroll
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const [inViewport] = useInViewport(loadMoreRef, { root: getScrollElement() });

  // Fetch data function
  const fetchData = useCallback(
    async (currentOffset: string = "") => {
      if (isLoadingRef.current) return;
      isLoadingRef.current = true;
      setIsLoading(true);

      try {
        const res = await getWebDynamicFeedSpace({
          host_mid: mid,
          offset: currentOffset,
          type: "video",
          platform: "web",
        });

        if (res.code === 0) {
          const videos = res.data.items.filter(item => item.type === DynamicType.Av);
          setItems(prev => (currentOffset === "" ? videos : [...prev, ...videos]));
          setOffset(res.data.offset);
          setHasMore(res.data.has_more);
        }
      } finally {
        isLoadingRef.current = false;
        setIsLoading(false);
        setInitialized(true);
      }
    },
    [mid],
  );

  // Initial load
  useMount(() => {
    fetchData("");
  });

  // Load more when sentinel is in viewport
  useEffect(() => {
    if (inViewport && hasMore && !isLoading && initialized) {
      fetchData(offset);
    }
  }, [inViewport, hasMore, isLoading, fetchData, offset, initialized]);

  if (!initialized && isLoading) {
    return <StageSkeleton rows={4} />;
  }

  if (initialized && items.length === 0) {
    return <StageState kind="empty" icon="bell" title="暂无动态" desc="这位创作者最近没有发布视频动态。" />;
  }

  return (
    <div className="w-full">
      <div className="flex flex-col">
        {items.map((item, index) => (
          <DynamicItem key={`${item.id_str}-${index}`} item={item} />
        ))}
      </div>

      <div ref={loadMoreRef} className="flex w-full justify-center py-4">
        {isLoading && <span className="sec-count">加载中…</span>}
        {!hasMore && items.length > 0 && <span className="sec-count">已显示全部动态</span>}
      </div>
    </div>
  );
};

export default DynamicList;
