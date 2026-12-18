#!/usr/bin/env bash
# S8 验收一键门禁（实现侧）。
#
# 依次运行：壳层矩阵 → 舞台几何 → 交互回归 → 键盘焦点 → 运行时对比度。
# 不包含逐图像素比对；那一步需要先采集截图（app-probe --shots）再跑 compare:app / compare:content。
#
# 用法：
#   bash tools/design-fidelity/stage/run-s8.sh [base-url]
#   pnpm verify:s8 -- http://127.0.0.1:4174
#
# 建议对生产构建运行（serve-app.mjs 静态伺服），避免 dev server 的 HMR 刷新打断采样。
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE="${1:-http://localhost:5678}"

run() {
  echo
  echo "▸ $1"
  shift
  node "$@"
}

run "壳层矩阵 probe:app" "$HERE/app-probe.mjs" --url "$BASE"
run "舞台几何 probe:stage" "$HERE/stage-geometry.mjs" --url "$BASE"
run "交互回归 probe:interaction" "$HERE/interaction-probe.mjs" --url "$BASE"
run "键盘与焦点 probe:a11y" "$HERE/a11y-keyboard.mjs" --url "$BASE"
run "运行时对比度 probe:contrast" "$HERE/a11y-contrast.mjs" --url "$BASE"

echo
echo "✔ S8 实现侧门禁通过（${BASE}）"
