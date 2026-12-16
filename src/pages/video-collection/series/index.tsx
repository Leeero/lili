import { useParams } from "react-router";

import { CollectionDetail } from "../detail/collection-detail";
import { useSeriesCollectionConfig } from "./use-config";

/** 系列详情。数据源配置在 `useSeriesCollectionConfig`，本文件只做外壳。 */
const Series = () => {
  const { id } = useParams();
  const config = useSeriesCollectionConfig();

  return <CollectionDetail id={id} config={config} />;
};

export default Series;
