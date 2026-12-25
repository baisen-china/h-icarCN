#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成钢琴练习模块的 PWA 图标（纯 Python，无第三方依赖）

输出：docs/piano/icon-192.png、docs/piano/icon-512.png
图案：暖米色底 + 顶部强调色条 + 一排钢琴键
"""
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(os.path.dirname(HERE), "docs", "piano")


def write_png(path, width, height, rgb_rows):
    raw = b"".join(b"\x00" + row for row in rgb_rows)

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", ihdr)
           + chunk(b"IDAT", zlib.compress(raw, 9))
           + chunk(b"IEND", b""))
    with open(path, "wb") as f:
        f.write(png)
    return len(png)


def build(size):
    W = H = size
    px = [[246, 241, 231] for _ in range(W * H)]

    def rect(x0, y0, x1, y1, rgb):
        x0, x1 = max(0, int(x0)), min(W, int(x1))
        y0, y1 = max(0, int(y0)), min(H, int(y1))
        col = list(rgb)
        for y in range(y0, y1):
            base = y * W
            for x in range(x0, x1):
                px[base + x] = col

    # 顶部强调色条（品牌色 #8a5d22）
    rect(0, 0, W, H * 0.16, (138, 93, 34))

    # 键盘区
    m = W * 0.07
    ky0 = H * 0.26
    ky1 = H - m
    kw = (W - 2 * m) / 7.0
    gap = max(1.0, W * 0.006)

    # 白键
    for i in range(7):
        x0 = m + i * kw + (gap / 2 if i else 0)
        x1 = m + (i + 1) * kw - (gap / 2 if i < 6 else 0)
        rect(x0, ky0, x1, ky1, (255, 255, 255))
        rect(x0, ky1 - H * 0.035, x1, ky1, (216, 205, 180))

    # 黑键：C# D# F# G# A# —— 位于白键交界处
    bw = kw * 0.58
    bh = (ky1 - ky0) * 0.60
    for i in (1, 2, 4, 5, 6):
        cx = m + i * kw
        rect(cx - bw / 2, ky0, cx + bw / 2, ky0 + bh, (59, 48, 36))

    rows = [bytes(v for p in px[y * W:(y + 1) * W] for v in p) for y in range(H)]
    return rows


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for size in (192, 512):
        rows = build(size)
        path = os.path.join(OUT_DIR, "icon-%d.png" % size)
        n = write_png(path, size, size, rows)
        print("生成", path, n, "bytes")


if __name__ == "__main__":
    main()
