# stage 保真作用域（「场灯」）

> 目的：让「实现是否偏离设计稿」由脚本判定，而不是靠人保证。
> 真值：`docs/proposals/stage-2026-12/README.md` + `prototype/`（原型是视觉真值，文档解释为什么）。

## 真值模型

```
原型（唯一视觉真值，入库）
   ↓ capture.mjs（无头 Chrome，冻结时间与动画）
参考图（生成物，out/，不入库）
   ↓ compare.py
实现截图（S1 起接入，同一 fixture / 同一宽度）
```

- 参考图**不提交**：212 张约 37 MB，且可从原型逐字节重生成。入库的是**生成规则**（`screens.json` + 采集器）。
- 原型一旦改动，参考图随之变化 —— 这是设计变更，必须走 `SPEC-CHANGELOG.md` 的流程并重新采集，不允许「改了原型顺手改实现」。

## 清单

- `screens.json`：屏幕 × 状态 × 变体 × 弹层的唯一清单；含实现路由。
- `capture.mjs`：无头 Chrome（CDP）逐行采集，裁切 `#win` 本体（1280×800 / 1200×800，DPR 1）。
- `compare.py`：逐图比对（最大通道差、超阈像素占比）。
- `matrix.mjs`：由清单生成 `docs/proposals/stage-2026-12/SCREEN-MATRIX.md`，防止矩阵与清单分叉。
- `run.sh`：采集两轮 → 比对 → 生成矩阵（`pnpm verify:stage`）。
- `stage-boundary.json`：阶段边界声明（先声明、再改代码）。

### 实现侧工具（S8）

- `app-probe.mjs`（`pnpm probe:app`）：14 条常规路由 × 1280/1200 的壳层矩阵；`--shots` 采集实现截图到 `out/app`。
- `compare-app-shell.py`（`pnpm compare:app`）：壳层带（左轨 / 顶栏左）像素差，按抗锯齿例外口径 ≤12% 判 PASS。
- `compare-app-content.py`（`pnpm compare:content`）：浏览内容区像素差 + 16px 瓦片块级差异；`content-baseline.json` 记录基线，只拦回归。
- `stage-geometry.mjs`（`pnpm probe:stage`）：原型 vs 实现的舞台三灯几何比对（±2px），实现侧注入固定播放项。
- `interaction-probe.mjs`（`pnpm probe:interaction`）：固定播放项下的交互回归（舞台菜单 / 队列 / 收藏 / 登录 / 设置页签 / 下载提示），Web 桩不实际播放音频、不完成登录。
- `menu-probe.mjs`（`pnpm probe:menu -- --widths 1400,1200 --heights 800,620`）：打开暗场工具条「更多」/ 播放模式 / 倍速 / 音量与左轨「更多」/ 账户浮层，量每个 `.menu` 的四边溢出与 `max-height`；任一浮层越出视口即退出码 1。
- `a11y-keyboard.mjs`（`pnpm probe:a11y`）：Tab 焦点遍历、`:focus-visible` 与可见指示、左轨 Space 导航、搜索框输入 + Enter。
- `a11y-contrast.mjs`（`pnpm probe:contrast`）：运行时按 WCAG AA 检查各路由可见文字；跳过禁用控件与渐变背景子树。
- `run-s8.sh`（`pnpm verify:s8 -- <base-url>`）：串起壳层矩阵、舞台几何、交互回归、键盘焦点与运行时对比度。
- `mock-capture.mjs` / `mock-data.mjs`（`pnpm mock:capture`）：用 CDP 网络夹具把原型数据注入实现，采集默认 / 空 / 加载 / 错误 / 未登录态到 `out/mock`，并记录艺术元素矩形。
- `compare-app-masked.py`（`pnpm compare:masked`）：遮蔽占位封面 / 头像后比较内容区，专注文字与版式。
- 实现侧采集建议对**生产构建**运行（`serve-app.mjs` 静态伺服），避开 dev HMR 整页刷新。

## 复现性

采集器做了四件事保证可复现：

1. 固定视口 1400×900、DPR 1；隐藏演示条，窗口 `--fit=1`，只截 `#win`。
2. 采集前清空全部 interval，固定 `S.time = 47` 与 `S.playing = true`（进度条与暂停键稳定）。
3. `Emulation.setEmulatedMedia` 模拟 `prefers-reduced-motion: reduce`，CSS 动画全部停止。
4. 状态切换后等两帧再截。

实测（2026-12-11）：初始 176 张连采两轮，173 张逐字节一致，3 张最大通道差为 2、超阈像素占比 0.002%（文字抗锯齿级别）；补齐规格缺口后重采为 212 张，两轮全部在 **|Δ|≤2、超阈 0%** 内。闸门容差定为 |Δ|≤2 且超阈像素 0% —— 见 `run.sh`。

## 用法

```bash
# 全量采集 + 确定性自检 + 生成矩阵
pnpm verify:stage

# 只跑某个前缀（调试用）
pnpm verify:stage discover

# 单独采集 / 比对 / 生成矩阵
node tools/design-fidelity/stage/capture.mjs --out tools/design-fidelity/stage/out/ref-a
tools/design-fidelity/.venv/bin/python tools/design-fidelity/stage/compare.py A B --thr 2
node tools/design-fidelity/stage/matrix.mjs

# 夹具态采集 + 遮蔽占位艺术后的内容比对
pnpm mock:capture
pnpm compare:masked
```

依赖：本机 Chrome/Chromium；`tools/design-fidelity/.venv`（pillow + numpy）。

## 新增一屏/一态

1. 先改原型（含状态与文案）。
2. 在 `screens.json` 增加行（`screens` / `variants` / `overlays`）。
3. `pnpm verify:stage` 生成参考图。
4. `node tools/design-fidelity/stage/matrix.mjs --check` 通过。
5. 在 `SPEC-CHANGELOG.md` 记一条（原因、影响屏、签字）。

## 已知限制

- 渲染结果与 Chrome 版本/平台有关；参考图只在同一环境内保证逐字节一致，跨机器以 |Δ|≤2 为准。
- 弹层截图里的焦点环来自弹窗自动聚焦，属预期；S1 接入实现侧时保持同一聚焦规则。
- 实现侧内容区不是「同数据」比对：原型用虚构夹具（`prototype/js/data.js`），实现走真实接口。`compare:content` 因此只做诊断 + 基线回归；严格内容像素闸门需要页面夹具注入，尚未实现。
- 舞台几何只判版式（位置 / 尺寸），不判曲名、封面、歌词文本。
