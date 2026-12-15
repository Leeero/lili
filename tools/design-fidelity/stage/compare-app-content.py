#!/usr/bin/env python3
"""实现截图 vs 原型参考图：内容区逐像素差（诊断 + 回归闸门）。

与 `compare-app-shell.py` 的分工：
  · 壳层带（左轨 / 顶栏左）已用抗锯齿例外口径 PASS；
  · 本脚本只量**内容区**：x 72..w-360、y 56..h-56（浏览区，不含 360px 舞台与底部条），
    逐像素严格阈值 |Δ|>2，并按 16px 瓦片聚合出「块级差异」包围盒。

为什么内容区不直接设「通过 / 未通过」：
  原型的内容是**虚构夹具数据**（`docs/proposals/stage-2026-12/prototype/js/data.js`），
  实现渲染的是真实接口数据。同一状态下标题、行数、封面、账户态本来就会不同；
  把这类差异判成视觉回归会制造噪音。因此本脚本：
    1. 输出每个配对的像素占比与块级差异包围盒，供逐项归类（数据差异 / 版式差异）；
    2. 提供 `--baseline` 回归闸门：新采集不得比基线恶化超过 `--max-regression` 个百分点。
  等页面夹具（把原型数据注入页面）落地后，才可能对「同数据」的配对设严格像素闸门。

用法：
  .venv/bin/python tools/design-fidelity/stage/compare-app-content.py <ref-dir> <app-dir> \
      [--thr 2] [--tile 16] [--tile-thr 12] [--baseline content-baseline.json] [--markdown]
  ... --write-baseline content-baseline.json   # 记录当前值（仅在确认过归类后使用）
"""
from __future__ import annotations

import argparse
import json
import pathlib
from collections import deque

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("ref")
ap.add_argument("app")
ap.add_argument("--thr", type=int, default=2, help="严格口径的通道差阈值（默认 2）")
ap.add_argument("--tile", type=int, default=16, help="块级差异的瓦片边长（默认 16px）")
ap.add_argument("--tile-thr", type=float, default=12.0, help="瓦片平均通道差超过它才算块级差异（默认 12）")
ap.add_argument("--baseline")
ap.add_argument("--max-regression", type=float, default=0.5, help="允许比基线恶化的百分点（默认 0.5）")
ap.add_argument("--write-baseline")
ap.add_argument("--markdown", action="store_true")
args = ap.parse_args()

REF, APP = pathlib.Path(args.ref), pathlib.Path(args.app)
names = sorted({p.name for p in APP.glob("*.png")} & {p.name for p in REF.glob("*.png")})
if not names:
    raise SystemExit("没有可配对的截图")

TILE = args.tile


def tile_clusters(tiles: np.ndarray, ox: int, oy: int) -> list[dict]:
    """把「块级差异」瓦片按四邻接聚成包围盒，返回面积最大的几个。"""
    h, w = tiles.shape
    seen = np.zeros((h, w), bool)
    clusters = []
    for y in range(h):
        for x in range(w):
            if not tiles[y, x] or seen[y, x]:
                continue
            queue = deque([(x, y)])
            seen[y, x] = True
            x0 = x1 = x
            y0 = y1 = y
            count = 0
            while queue:
                cx, cy = queue.popleft()
                count += 1
                x0, x1 = min(x0, cx), max(x1, cx)
                y0, y1 = min(y0, cy), max(y1, cy)
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h and tiles[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        queue.append((nx, ny))
            clusters.append(
                {
                    "box": [ox + x0 * TILE, oy + y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE],
                    "tiles": count,
                }
            )
    clusters.sort(key=lambda item: item["tiles"], reverse=True)
    return clusters[:4]


rows = []
for name in names:
    ia = np.asarray(Image.open(REF / name).convert("RGB"))
    ib = np.asarray(Image.open(APP / name).convert("RGB"))
    h, w = min(ia.shape[0], ib.shape[0]), min(ia.shape[1], ib.shape[1])
    x0, y0, x1, y1 = 72, 56, w - 360, h - 56
    a = ia[y0:y1, x0:x1].astype(np.int16)
    b = ib[y0:y1, x0:x1].astype(np.int16)
    d = np.abs(a - b).max(axis=2)

    th, tw = d.shape[0] // TILE, d.shape[1] // TILE
    means = d[: th * TILE, : tw * TILE].reshape(th, TILE, tw, TILE).mean(axis=(1, 3))
    tiles = means > args.tile_thr
    clusters = tile_clusters(tiles, x0, y0)

    rows.append(
        {
            "file": name,
            "size": [w, h],
            "pct2": round(float((d > args.thr).mean() * 100), 4),
            "pct8": round(float((d > 8).mean() * 100), 4),
            "max": int(d.max()),
            "tiles": int(tiles.sum()),
            "clusters": clusters,
        }
    )

if args.markdown:
    print("| 截图 | 浏览区 >2 | >8 | 块级差异瓦片 | 主要差异块（x,y,w,h） |")
    print("| --- | --- | --- | --- | --- |")
    for row in rows:
        boxes = "；".join(f"({c['box'][0]},{c['box'][1]},{c['box'][2]},{c['box'][3]})" for c in row["clusters"])
        print(f"| `{row['file']}` | {row['pct2']:.2f}% | {row['pct8']:.2f}% | {row['tiles']} | {boxes or '—'} |")
else:
    for row in rows:
        boxes = " ".join(f"({c['box'][0]},{c['box'][1]},{c['box'][2]},{c['box'][3]})×{c['tiles']}" for c in row["clusters"])
        print(
            f"{row['file']}: browse >{args.thr}={row['pct2']:.4f}%  >8={row['pct8']:.4f}%  "
            f"max={row['max']:3d}  tiles={row['tiles']:3d}  {boxes}"
        )

payload = {row["file"]: {"pct2": row["pct2"], "pct8": row["pct8"], "tiles": row["tiles"]} for row in rows}

if args.write_baseline:
    pathlib.Path(args.write_baseline).write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n")
    print(f"\n已写入基线：{args.write_baseline}")

print(
    f"\n配对 {len(rows)} 组；阈值 |Δ|>{args.thr}，块级瓦片 {TILE}px / 均值>{args.tile_thr:g}；"
    "只比较浏览内容区（不含舞台与底条），不构成同数据像素闸门。"
)

if args.baseline:
    baseline = json.loads(pathlib.Path(args.baseline).read_text())
    regressions = []
    for name, row in payload.items():
        base = baseline.get(name)
        if not base:
            continue
        delta = row["pct2"] - base["pct2"]
        if delta > args.max_regression:
            regressions.append((name, base["pct2"], row["pct2"], delta))
    if regressions:
        print(f"✖ {len(regressions)} 组比基线恶化超过 {args.max_regression} 个百分点：")
        for name, old, new, delta in regressions:
            print(f"  {name}: {old:.4f}% → {new:.4f}%（+{delta:.4f}）")
        raise SystemExit(1)
    print(f"✔ 未超过基线容差（{args.max_regression} 个百分点）")
