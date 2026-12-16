#!/usr/bin/env python3
"""夹具态内容区比对：遮蔽占位封面 / 头像后，按严格阈值量文字与版式差异。

为什么需要遮蔽：原型与实现的封面都是「抽象封套」占位艺术，色相由各自的数据键
推导，逐像素比较只会量到占位色差，量不到版式。`mock-capture.mjs` 会记录每张
截图里的艺术元素矩形（`rects.json`），本脚本把这些区域从两边同时挖掉。

用法：
  .venv/bin/python compare-app-masked.py out/ref-a out/mock --rects out/mock/rects.json \
      [--thr 2] [--pad 10] [--markdown]
"""
from __future__ import annotations

import argparse
import json
import pathlib

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("ref")
ap.add_argument("app")
ap.add_argument("--rects", required=True)
ap.add_argument("--thr", type=int, default=2)
ap.add_argument("--pad", type=int, default=10, help="艺术矩形向外扩展的像素（阴影 / 圆角）")
ap.add_argument("--markdown", action="store_true")
args = ap.parse_args()

REF, APP = pathlib.Path(args.ref), pathlib.Path(args.app)
RECTS = json.loads(pathlib.Path(args.rects).read_text())
names = sorted({p.name for p in APP.glob("*.png")} & {p.name for p in REF.glob("*.png")})

rows = []
for name in names:
    ia = np.asarray(Image.open(REF / name).convert("RGB")).astype(np.int16)
    ib = np.asarray(Image.open(APP / name).convert("RGB")).astype(np.int16)
    h, w = min(ia.shape[0], ib.shape[0]), min(ia.shape[1], ib.shape[1])
    ia, ib = ia[:h, :w], ib[:h, :w]
    d = np.abs(ia - ib).max(axis=2)
    mask = np.zeros((h, w), bool)
    for x, y, rw, rh in RECTS.get(name, []):
        x0 = max(0, x - args.pad)
        y0 = max(0, y - args.pad)
        x1 = min(w, x + rw + args.pad)
        y1 = min(h, y + rh + args.pad)
        mask[y0:y1, x0:x1] = True
    x0, y0, x1, y1 = 72, 56, w - 360, h - 56
    region = d[y0:y1, x0:x1]
    region_mask = mask[y0:y1, x0:x1]
    measured = region[~region_mask]
    if measured.size == 0:
        continue
    rows.append(
        {
            "file": name,
            "pct": round(float((measured > args.thr).mean() * 100), 4),
            "pct8": round(float((measured > 8).mean() * 100), 4),
            "max": int(measured.max()),
            "masked": round(float(region_mask.mean() * 100), 2),
        }
    )

if args.markdown:
    print("| 截图 | 遮蔽后 >2 | >8 | 遮蔽面积 |")
    print("| --- | --- | --- | --- |")
    for row in rows:
        print(f"| `{row['file']}` | {row['pct']:.2f}% | {row['pct8']:.2f}% | {row['masked']:.1f}% |")
else:
    for row in rows:
        print(
            f"{row['file']}: masked >{args.thr}={row['pct']:.4f}%  >8={row['pct8']:.4f}%  "
            f"max={row['max']:3d}  遮蔽={row['masked']:.1f}%"
        )

print(
    f"\n配对 {len(rows)} 组；阈值 |Δ|>{args.thr}，艺术矩形外扩 {args.pad}px；"
    "只比较浏览内容区，遮蔽占位封面 / 头像。"
)
