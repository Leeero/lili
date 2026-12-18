# NOW.md — 当前状态

> 接续任务时读；状态实质变化时更新。事实与推断分开，缺失标「待核实」。

## 当前目标

「场灯」（stage）交互与视觉重构的 S8 验收收口。分支 `refactor/stage-lights`；未合并 `master`。

## 进展

- **S0–S7 已完成**：规格冻结、令牌与组件、场灯壳层与舞台、页面 A/B/C、独立窗口、旧壳层清理。
- **S8 实现侧自动化验收已完成**：
  - 路由矩阵、壳层几何、舞台三灯几何；
  - 交互回归 42 项、键盘焦点 193 个停靠点、运行时对比度 250 处；
  - 夹具态内容比对 66 场景 / 128 张（含登录失效与 track 空态），遮蔽占位封面后比对；
  - 全量 vitest **54 文件 / 232 条**、生产构建、`verify:s8` 通过。
- **v1.3 修订（2026-12-16，未提交）**：网格瓦片封面改为跟随源图 16:9 不裁切（替代已决事项 1 的「统一裁切 1:1」），舞台封面与行缩略图仍方形；原型、参考图 212 张（两轮 `|Δ|≤2`、超阈 0%）、`run-s8.sh` 五项探针与三份 stage 测试均已复验。详见 [`SPEC-CHANGELOG.md`](../proposals/stage-2026-12/SPEC-CHANGELOG.md) v1.3。
- **暗场视频三处修正（2026-12-16，未提交）**：`.video-on` 选择器特异性导致分P 面板漏出、`.dark-cols` 被列表面板盖住点不动、画面底部占位文案与自带字幕重叠（改为仅在无真实画面时显示）。
- **列表行去空轨道 + 密度收紧（2026-12-16，未提交）**：`.row` 无自定义列时改 5 列（`no-cols`），标题显式 `flex: 1 1 auto`，操作按钮 28→24px，原型同步并重采参考图 212 张（`|Δ|=0`）；我的音乐左栏 208px、工具栏两排、窄栏容器查询降级。
- **我的音乐改 master-detail（2026-12-16，未提交）**：一级页去掉卡片墙，左栏播放列表（合集/系列折叠）+ 右栏内联曲目，右栏复用详情页数据源配置与 `useCollectionDetail`；原型 library 屏尚未同步，像素比对暂不作数。
- **下拉菜单锚点修正（2026-12-16，未提交）**：`StageSelect` 自带下拉（左对齐、贴下方 6px、与控件同宽、贴底翻转、滚动跟随），取代各页手写的「贴右侧 + 上移 40px」定位；设置 / 字体 / 区号 / 排序全部统一。参考矩阵无下拉展开屏，无需重采；`run-s8.sh` 全绿。
- **浮层贴边（2026-12-17，未提交）**：暗场工具条贴窗口下沿，`position: fixed` 的「更多」/ 倍速 / 音量浮层会整块被窗口裁掉。`ui/stage/overlay` 新增 `useViewportFit`：量自然尺寸后把浮层夹进视口（越界才向上 / 向左收），比视口还高则加 `data-contained` 就地滚动；`StageMenu` 与新增的 `StagePopover`（音量）共用一套，左轨 / 列表行 / 关注 / 动态 / 队列 / 本地音乐等 10 处 `useStageMenu` 调用点一并生效。顶栏搜索建议列表补 `max-height`。新增 `pnpm probe:menu`（暗场 + 场灯 6 个浮层 × 多分辨率量四边溢出，越界退出码 1）：1400×900 下「更多」原溢出 6px、「倍速」27px，现全部为负值；1200×260 触发 `data-contained` 滚动路径。
- **非必需提示文案精简（2026-12-17，未提交）**：按 [`lili-microcopy-hints-audit-2026-12.md`](../lili-microcopy-hints-audit-2026-12.md) 的 A+B 清单执行——页头 sub 只留计数（我的音乐 / 队列 / 本地音乐 / 关注 / 搜索 / 榜单），删掉「左轨单独进入」「在同一个队列里」「来自 B 站」「不是歌曲曲库」这类跨页机制说明；我的音乐隐藏计数改成可点的「恢复」（跳 `/settings?tab=general`），全隐藏时空态给恢复按钮；未登录提示条从 5 套措辞收敛为详情页 1 条；队列页尾操作说明、设置页两处「本地音乐目录」指路、舞台视频占位注释、左轨「更多」长 tooltip 删除；搜索 / 下载 / 推荐 / 错误兜底与硬编码空态按 B 组改写；列表尾注统一「已全部载入」。连带修掉 `hiddenCount` 未去重导致的多算。浏览器实测 1400×900 / 1200×800 通过，相关 vitest 全绿。
- 关键文档：[`S8-ACCEPTANCE.md`](../proposals/stage-2026-12/S8-ACCEPTANCE.md)、[`S8-SIGNOFF.md`](../proposals/stage-2026-12/S8-SIGNOFF.md)、[`S8-MANUAL-REGRESSION.md`](../proposals/stage-2026-12/S8-MANUAL-REGRESSION.md)、[`IMPLEMENTATION-PLAN.md`](../proposals/stage-2026-12/IMPLEMENTATION-PLAN.md)。

## 阻塞 / 待核实

- **发布前 Electron 手工回归未执行**：真实音频播放、短信 / 密码 / 扫码登录、真实下载、迷你窗 / 托盘窗口行为、本地目录扫描。
- **签字与合并未完成**：设计与实现签字栏为空；G8 未宣布 PASS；是否合并 `master` / 是否提 PR 未决定（此前指示为不提交 PR）。
- settings 加载 / 错误态在实现中没有请求态（配置来自本地持久化），文档标为不适用；mini / tray 只做独立视口几何与结构核对。
- mini / tray 的背景 tint 来自主进程快照 / 封面取色，未做画布级像素比对。

## 下一步

1. 在 Electron 里执行发布前手工回归清单。
2. 双方签字后决定合并 `master` 的方式（直接合并或先 PR）。
3. 如需继续收窄残差：补充接口不提供的字段（粉丝数、投稿数、下载时长）或补齐设置页请求态。

## 证据入口

- 提交历史：`git log --oneline master..HEAD`
- 验收记录：[`S8-ACCEPTANCE.md`](../proposals/stage-2026-12/S8-ACCEPTANCE.md)
- 逐屏签字：[`S8-SIGNOFF.md`](../proposals/stage-2026-12/S8-SIGNOFF.md)
- 保真工具：[`tools/design-fidelity/stage/README.md`](../../tools/design-fidelity/stage/README.md)
- 发版路径：`.workbuddy/memory/MEMORY.md`「许可证 / 打包 / 发版」
