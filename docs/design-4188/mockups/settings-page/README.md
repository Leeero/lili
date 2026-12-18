# 设置页视觉稿（2026-12-04）

设置页重做（`cd84e3b`）期间的静态视觉稿，用于对齐配色、间距与控件形态。

| 文件 | 说明 |
| --- | --- |
| [`index.html`](./index.html) | 单文件静态稿，样式内联，浏览器直接打开即可 |
| [`desktop-1440.png`](./desktop-1440.png) | 1440 宽导出图 |
| [`mobile-390.png`](./mobile-390.png) | 390 宽导出图 |

## 它不是真值

- 稿内色值与几何是**照抄实现与令牌的副本**，不是来源。真值优先级见上级 [`README.md`](../../README.md)。
- 实现必须消费 `--lili-4188-*` 令牌，不得把 `index.html` 里的字面值带进组件。
- 与实现冲突时以实现和 [阶段 8 产物](../../phase8/README.md) 的验收记录为准，本稿不作验收依据。

## 打开方式

```bash
open docs/design-4188/mockups/settings-page/index.html
```
