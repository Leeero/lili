# stage「场灯」基础层

> 设计真值：`docs/proposals/stage-2026-12/README.md` + `prototype/`。
> 本目录只放基础令牌、图标与无业务状态的纯组件；页面与壳层在后续工作包接入。

## 目录

```
src/ui/tokens/stage/     palette.css / geometry.css / index.css（变量名与原型一致）
src/ui/stage/            icons、cover、primitives、display、overlay、tint、stage.css
src/pages/stage-system/  DEV 组件展厅（/#/stage-system），只用于逐件核对
```

## 作用域

- 所有令牌挂在 `.lili-theme-stage` 下，迁移期与 4188 页面并存，互不覆盖。
- 组件 CSS 类名与原型逐字一致：`.btn` / `.row` / `.tag` / `.cover` / `.menu` / `.modal` / `.state`。
- 字面色值只允许出现在 `src/ui/tokens/stage/palette.css`；`tools/design-fidelity/check-literals.mjs` 已把该文件加入白名单，组件文件出现字面色值会被拦下。

## 组件契约

| 组件 | 关键语义 |
| --- | --- |
| `StageButton` / `StageIconButton` | 原生 `<button>`；图标按钮必须有 `aria-label`；选中态 `aria-pressed` |
| `StageTabs` / `StageSegmented` / `StageChip` | `role=tablist/tab` + `aria-selected`；分段与药丸用 `aria-pressed` |
| `StageSwitch` | `role=switch` + `aria-checked` |
| `StageRows` / `StageRow` | 行高 56 / 紧凑 44；当前行灯黄标题与灯柱；失效行无播放键；本地文件不出现收藏/下载 |
| `StageCover` | 真实封面：方形画幅（舞台 / 行）居中裁切，`.tile` 内跟随源图 16:9 不裁切（v1.3）；缺失时按 `hue/seed` 生成确定性封套；`noCover` 显示「无封面」 |
| `StageSelect` | 传 `items` / `onSelect` 时自带下拉：贴控件下方、左对齐、与控件同宽（不小于 196），贴底翻到上方，滚动跟随；`aria-haspopup=menu` + `aria-expanded`；Esc / 点外部关闭并归还焦点 |
| `StageMenu` | `role=menu/menuitem`；分隔线 `role=separator`；危险项与禁用项保留语义；传 `anchorElement` 时自贴锚点并支持方向键 / Home / End / Esc |
| `StageModal` | `role=dialog` + `aria-modal` + `aria-labelledby`；Esc 与遮罩关闭 |
| `StageState` | 空 / 错误 / 未登录；错误态 `role=alert`，其余 `role=status` |
| `StageSkeleton` | `aria-busy`，行 / 瓦片 / 头图三种同形骨架，不用转圈 |
| `StageToast` | `role=status` |

## 封面取色

`tint.ts` 从图片缩样取平均色转 HSL；跨域、加载失败、纯色（饱和度 < 12）或无封面时回退到
`212 20% 55%`。取色只在换歌时做一次，结果写入舞台的 `--tint` / `--tint-rgb`，不染浏览区。

## 验证

```bash
pnpm vitest run tests/design-stage-components.test.tsx tests/design-stage-tokens.test.ts
pnpm verify:literals
pnpm dev   # 打开 /#/stage-system
```

展厅按 1280×800 与 1200×800 实测：按钮 34/圆角 10、行 56/圆角 8、标签 18、封面圆角 6、
开关 38×22、弹窗宽 420、菜单最小宽 196；标题走宋体、时间走 tabular-nums。
