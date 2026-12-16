import { useParams } from "react-router";

import { CollectionDetail } from "../detail/collection-detail";
import { useFavoriteCollectionConfig } from "./use-config";

/** 收藏夹详情。数据源配置在 `useFavoriteCollectionConfig`，本文件只做外壳。 */
const Favorites = () => {
  const { id: favFolderId } = useParams();
  const config = useFavoriteCollectionConfig(favFolderId);

  return <CollectionDetail id={favFolderId} config={config} />;
};

export default Favorites;
