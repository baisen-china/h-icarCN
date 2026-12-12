"""把 qrcode/modules.json 的二维码矩阵渲染为 PNG。
输出到 docs/qr/<key>.png，供小程序 <image> 加载并支持微信长按识别。
"""
import io
import json
import os
import sys

from PIL import Image

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(BASE, "scripts", "qrcode", "modules.json")
OUT = os.path.join(BASE, "docs", "qr")

SCALE = 12       # 每个模块的像素边长
BORDER = 4       # 静默区模块数（标准要求 >=4）


def render(size, rows, scale=SCALE, border=BORDER):
    dim = (size + border * 2) * scale
    img = Image.new("L", (dim, dim), 255)  # L 模式 = 灰度，8bit
    px = img.load()
    for r, row in enumerate(rows):
        for c, v in enumerate(row):
            if not v:
                continue
            x0 = (c + border) * scale
            y0 = (r + border) * scale
            for dy in range(scale):
                for dx in range(scale):
                    px[x0 + dx, y0 + dy] = 0
    return img


def main():
    with io.open(SRC, encoding="utf-8") as f:
        data = json.load(f)

    if not os.path.isdir(OUT):
        os.makedirs(OUT)

    for key, item in sorted(data.items()):
        img = render(item["size"], item["rows"])
        path = os.path.join(OUT, key + ".png")
        img.save(path, "PNG", optimize=True)
        print("%-10s %dx%d  %6d bytes  -> %s" % (
            key, img.width, img.height, os.path.getsize(path),
            os.path.relpath(path, BASE).replace("\\", "/")))


if __name__ == "__main__":
    sys.exit(main())
