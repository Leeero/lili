import { useParams } from "react-router";

import { CollectionDetail } from "../detail/collection-detail";
import { useSeasonCollectionConfig } from "./use-config";

/** 视频合集详情。数据源配置在 `useSeasonCollectionConfig`，本文件只做外壳。 */
const VideoCollections = () => {
  const { id } = useParams();
  const config = useSeasonCollectionConfig(id);

  return <CollectionDetail id={id} config={config} />;
};

export default VideoCollections;
