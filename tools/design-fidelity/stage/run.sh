#!/usr/bin/env bash
# 「场灯」保真闸门（S0 阶段：原型自检）。
#
# 做三件事：
#   1. 采集参考图两轮（原型 → out/ref-a / out/ref-b）
#   2. 逐图比对，要求 |Δ|≤2 且超阈像素占比 0（证明参考集可复现）
#   3. 重新生成 SCREEN-MATRIX.md 并校验它没有和 screens.json 分叉
#
# 用法：
#   pnpm verify:stage            # 全量
#   pnpm verify:stage discover   # 只跑某前缀（透传给 capture.mjs --only）
#
# 依赖：Chrome/Chromium（CDP）、tools/design-fidelity/.venv（pillow + numpy）。
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
OUT="$HERE/out"
ONLY="${1:-}"

PY="$HERE/../.venv/bin/python"
if ! "$PY" -c "import numpy, PIL" >/dev/null 2>&1; then
  PY="${LILI_FIDELITY_PYTHON:-python3}"
fi
if ! "$PY" -c "import numpy, PIL" >/dev/null 2>&1; then
  echo "需要 pillow + numpy。请先运行一次 tools/design-fidelity/run.sh 准备虚拟环境。" >&2
  exit 127
fi

ARGS=()
if [ -n "$ONLY" ]; then ARGS=(--only "$ONLY"); fi

cd "$ROOT"
echo "▸ 采集 ref-a"
node "$HERE/capture.mjs" --out "$OUT/ref-a" ${ARGS[@]+"${ARGS[@]}"}
echo "▸ 采集 ref-b（确定性对照）"
node "$HERE/capture.mjs" --out "$OUT/ref-b" ${ARGS[@]+"${ARGS[@]}"}
echo "▸ 比对"
"$PY" "$HERE/compare.py" "$OUT/ref-a" "$OUT/ref-b" --thr 2 --pct 0
echo "▸ 矩阵一致性"
node "$HERE/matrix.mjs"
