#!/usr/bin/env python3
"""逐图比对两张截图目录（按文件名配对）。

用途：
  · 自检：同一状态连采两次 → 逐字节一致（max diff = 0）
  · 保真：参考图（原型）对实现截图 → 报最大差值、超阈值像素占比与最差若干对

用法：
  tools/design-fidelity/.venv/bin/python tools/design-fidelity/stage/compare.py A B [--thr 2] [--pct 0.1]

退出码：任一配对超出阈值 → 1；文件名集合不一致 → 2。
"""
from __future__ import annotations

import argparse
import pathlib
import sys

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("a")
ap.add_argument("b")
ap.add_argument("--thr", type=int, default=2, help="像素通道差值阈值（0–255）")
ap.add_argument("--pct", type=float, default=0.0, help="允许的超阈值像素占比 %%（默认 0，严格）")
ap.add_argument("--top", type=int, default=12)
args = ap.parse_args()

A, B = pathlib.Path(args.a), pathlib.Path(args.b)
if not A.is_dir() or not B.is_dir():
    print("目录不存在", A, B, file=sys.stderr)
    sys.exit(2)

names_a = {p.name for p in A.glob("*.png")}
names_b = {p.name for p in B.glob("*.png")}
if names_a != names_b:
    print("文件集合不一致：", file=sys.stderr)
    print("  仅 A：", sorted(names_a - names_b)[:10], file=sys.stderr)
    print("  仅 B：", sorted(names_b - names_a)[:10], file=sys.stderr)
    sys.exit(2)

rows = []
for name in sorted(names_a):
    ia = np.asarray(Image.open(A / name).convert("RGB")).astype(np.int16)
    ib = np.asarray(Image.open(B / name).convert("RGB")).astype(np.int16)
    if ia.shape != ib.shape:
        rows.append((name, 999, 100.0, ia.shape, ib.shape))
        continue
    d = np.abs(ia - ib).max(axis=2)
    bad = float((d > args.thr).mean() * 100.0)
    rows.append((name, int(d.max()), round(bad, 4), ia.shape[:2], ib.shape[:2]))

rows.sort(key=lambda r: (-r[1], -r[2]))
failed = [r for r in rows if r[1] > args.thr and r[2] > args.pct]
print(f"配对 {len(rows)} 组 · 阈值 |Δ|>{args.thr} · 允许占比 {args.pct}%")
for name, mx, pct, sa, sb in rows[: args.top]:
    print(f"  {name}: maxΔ={mx:>3}  超阈={pct:>7.4f}%  {sa}")
if failed:
    print(f"\n✖ 未通过 {len(failed)} 组")
    sys.exit(1)
print("\n✔ 全部通过")
