import { useMemo } from "react";
import { useSearchParams } from "react-router";

import { CollectionType } from "@/common/constants/collection";

import VideoCollections from "./collections";
import Favorites from "./favorites";
import Series from "./series";

const Folder = () => {
  const [searchParams] = useSearchParams();

  // type 不在 21/31 内（缺省、0、历史脏链接）一律按收藏夹渲染 —— 三个分支
  // 全不命中时页面只剩壳层、内容区整片空白，比报错更难排查。
  const collectionType = useMemo(() => {
    const raw = Number(searchParams.get("type"));
    return raw === CollectionType.VideoCollections || raw === CollectionType.VideoSeries
      ? (raw as CollectionType)
      : CollectionType.Favorite;
  }, [searchParams]);

  return (
    <>
      {collectionType === CollectionType.Favorite && <Favorites />}
      {collectionType === CollectionType.VideoCollections && <VideoCollections />}
      {collectionType === CollectionType.VideoSeries && <Series />}
    </>
  );
};

export default Folder;
