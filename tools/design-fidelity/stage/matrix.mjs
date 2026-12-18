#!/usr/bin/env node
/**
 * 由 screens.json 生成 SCREEN-MATRIX.md —— 屏幕矩阵是「可实现的界面清单」。
 *
 * 为什么生成而不是手写：矩阵一旦与采集清单分叉，就会出现「文档里有、脚本没采」
 * 的行，保真闸门就漏了。唯一来源是 screens.json，矩阵只是它的可读视图。
 *
 * 用法：node tools/design-fidelity/stage/matrix.mjs [--check]
 *   默认写入 docs/proposals/stage-2026-12/SCREEN-MATRIX.md
 *   --check 只比对，不写；不一致退出码 1（供 CI 使用）
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const SPEC = JSON.parse(readFileSync(path.join(ROOT, "tools/design-fidelity/stage/screens.json"), "utf8"));
const STATES = ["default", "empty", "loading", "error", "guest", "expired"];
const STATE_LABELS = {
  default: "默认",
  empty: "空",
  loading: "加载",
  error: "错误",
  guest: "未登录",
  expired: "登录失效",
};
const OUT = path.join(ROOT, "docs/proposals/stage-2026-12/SCREEN-MATRIX.md");
const CHECK = process.argv.includes("--check");

const id = (screen, state) => `\`${screen}/${state}\``;

const cell = (screen, state, states) => (states.includes(state) ? id(screen, state) : "—");

const rows = Object.entries(SPEC.screens).map(([screen, states]) => {
  const route = SPEC.routes?.[screen] || "—";
  return `| ${screen} | ${route} | ${STATES.map(s => cell(screen, s, states)).join(" | ")} |`;
});

const variants = SPEC.variants.map(v => `| ${v.id} | ${v.screen} | ${v.setup} |`).join("\n");
const overlays = SPEC.overlays.map(o => `| ${o.id} | ${o.screen} | ${(o.steps || []).join(" → ")} |`).join("\n");

const doc = `# 屏幕矩阵（「场灯」）

> 由 \`tools/design-fidelity/stage/screens.json\` 生成，请勿手改。
> 生成命令：\`node tools/design-fidelity/stage/matrix.mjs\`
> 设计真值：\`docs/proposals/stage-2026-12/prototype/\`（版本 ${SPEC.version}）

## 读法

- 每个状态在采集器里有一个稳定 id：\`screen/state\`；参考图文件名是 \`screen__state__width.png\`（width = ${SPEC.widths.join(" / ")}）。
- 标 \`—\` 的状态在该屏不适用（例如队列页没有「未登录」态）；实现时不得自行补一个。
- 实现路由以 \`src/routes.tsx\` 落地时为准；舞台的三种灯光是壳层状态，不是路由（见下表「舞台变体」）。
- **没有行 = 不允许实现。** 新增界面先加 \`screens\` / \`variants\` / \`overlays\`，再实现。

## 屏幕 × 状态

| 屏幕 | 实现路由 | ${STATES.map(s => STATE_LABELS[s]).join(" | ")} |
| --- | --- | ${STATES.map(() => "---").join(" | ")} |
${rows.join("\n")}

## 舞台变体（壳层状态）

| id | 屏幕 | 设置 |
| --- | --- | --- |
${variants}

## 弹层

| id | 屏幕 | 操作 |
| --- | --- | --- |
${overlays}

## 采集与比对

\`\`\`bash
# 参考图（原型 → out/ref-a），同时生成矩阵
pnpm capture:stage

# 确定性自检：连采两轮，|Δ|≤2 且超阈像素为 0
pnpm verify:stage
\`\`\`

参考图是生成物（约 37 MB / 212 张），不入库；真值永远是原型与 \`screens.json\`。
实现侧比对在 S1 接入：同一 fixture、同一宽度下截真实应用，与 \`out/ref-a\` 逐图比较。
`;

if (CHECK) {
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== doc) {
    console.error("SCREEN-MATRIX.md 与 screens.json 不一致，请运行 node tools/design-fidelity/stage/matrix.mjs");
    process.exit(1);
  }
  console.log("SCREEN-MATRIX.md 与 screens.json 一致");
} else {
  writeFileSync(OUT, doc);
  console.log("写入", path.relative(ROOT, OUT));
}
