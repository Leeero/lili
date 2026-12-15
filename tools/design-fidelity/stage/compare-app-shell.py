#!/usr/bin/env python3
"""实现截图 vs 原型参考图：壳层带逐像素差。

只比较两段不依赖业务数据的结构带：
  · 左轨 0..72（整高）
  · 顶栏 72..600 × 0..56（返回、搜索左半；避开右侧更新/账户差异）

用法：
  .venv/bin/python tools/design-fidelity/stage/compare-app-shell.py <ref-dir> <app-dir> [--thr 2]
输出：逐图 rail / topbar 的最大通道差与超阈像素占比；--markdown 输出报告。
"""
from __future__ import annotations

import argparse
import pathlib

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("ref")
ap.add_argument("app")
ap.add_argument("--thr", type=int, default=2)
ap.add_argument("--pct", type=float, default=12.0, help="允许的超阈像素占比 %%（抗锯齿例外）")
ap.add_argument("--markdown", action="store_true")
args = ap.parse_args()

REF, APP = pathlib.Path(args.ref), pathlib.Path(args.app)
names = sorted({p.name for p in APP.glob("*.png")} & {p.name for p in REF.glob("*.png")})

BANDS = {
    # 顶部 44px 是原型画的 macOS 红绿灯；底部 64px 是账户入口（登录态不同）。
    "rail": lambda w, h: (0, 44, 72, max(44, h - 64)),
    "topbar-left": lambda w, h: (72, 0, min(w - 360, 600), 56),
}


def diff(a: np.ndarray, b: np.ndarray, box: tuple[int, int, int, int]):
    x0, y0, x1, y1 = box
    aa = a[y0:y1, x0:x1]
    bb = b[y0:y1, x0:x1]
    d = np.abs(aa.astype(np.int16) - bb.astype(np.int16)).max(axis=2)
    return int(d.max()), round(float((d > args.thr).mean() * 100), 4)


rows = []
for name in names:
    ia = np.asarray(Image.open(REF / name).convert("RGB"))
    ib = np.asarray(Image.open(APP / name).convert("RGB"))
    h, w = min(ia.shape[0], ib.shape[0]), min(ia.shape[1], ib.shape[1])
    ia, ib = ia[:h, :w], ib[:h, :w]
    record = {"file": name}
    for band, box_fn in BANDS.items():
        mx, pct = diff(ia, ib, box_fn(w, h))
        record[band] = (mx, pct)
    rows.append(record)

if args.markdown:
    print("| 截图 | 左轨 maxΔ / 超阈 | 顶栏左 maxΔ / 超阈 |")
    print("| --- | --- | --- |")
    for row in rows:
        rail, top = row["rail"], row["topbar-left"]
        print(f"| `{row['file']}` | {rail[0]} / {rail[1]:.4f}% | {top[0]} / {top[1]:.4f}% |")
else:
    for row in rows:
        rail, top = row["rail"], row["topbar-left"]
        print(f"{row['file']}: rail maxΔ={rail[0]} pct={rail[1]:.4f}%  topbar maxΔ={top[0]} pct={top[1]:.4f}%")
failed = [row for row in rows if row["rail"][1] > args.pct or row["topbar-left"][1] > args.pct]
print(f"\n配对 {len(rows)} 组；阈值 |Δ|>{args.thr}，抗锯齿例外上限 {args.pct}%；只比较壳层结构带，不含页面内容。")
if not rows:
    raise SystemExit(2)
if failed:
    print(f"✖ 未通过 {len(failed)} 组：")
    for row in failed:
        print(f"  {row['file']}: rail={row['rail'][1]:.4f}% topbar={row['topbar-left'][1]:.4f}%")
    raise SystemExit(1)
print("✔ 壳层带通过（抗锯齿例外口径）")
