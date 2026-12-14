/** 舞台组件的领域形状。只放组件真正消费的字段，避免把 store 模型带进 UI 层。 */
export interface StageTrack {
  id: string;
  title: string;
  creator: string;
  creatorId?: string;
  /** 封面主色相；没有真实封面时用于生成确定性的抽象封套。 */
  hue: number;
  /** 封面副色相；缺省时由主色相推导。 */
  hue2?: number;
  /** 决定封套纹样，0–3。 */
  seed?: number;
  /** 秒。 */
  duration: number;
  /** 播放量；榜单列使用。 */
  playCount?: number;
  /** 分P 数量；>1 时行副标题追加「N 个分P」。 */
  parts?: number;
  src?: "online" | "local";
  /** B 站接口返回的失效条目。 */
  invalid?: boolean;
  /** 明确没有封面 —— 走占位而不是抽象封套。 */
  noCover?: boolean;
  /** 真实封面地址；缺失时由 hue/seed 生成抽象封套。 */
  cover?: string;
}

export interface StageCreator {
  id: string;
  name: string;
  hue: number;
}
