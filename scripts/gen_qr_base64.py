"""把 docs/qr/*.png 转成 base64，输出到 utils/qr-local.js。
用于小程序端在未配置 downloadFile 合法域名时的兜底显示（随包发布，不依赖网络）。
"""
import base64
import io
import json
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QR_DIR = os.path.join(BASE, "docs", "qr")
OUT = os.path.join(BASE, "utils", "qr-local.js")

keys = sorted(k[:-4] for k in os.listdir(QR_DIR) if k.endswith(".png"))

data = {}
for k in keys:
    with open(os.path.join(QR_DIR, k + ".png"), "rb") as f:
        data[k] = "data:image/png;base64," + base64.b64encode(f.read()).decode("ascii")

lines = [
    "// 工具二维码（本地 base64 兜底，随小程序包发布，不依赖网络域名配置）",
    "// 由 scripts/render_qr.py + scripts/gen_qr_base64.py 生成，请勿手工修改",
    "export default {",
]
for k in keys:
    lines.append("  %s: '%s'," % (k, data[k]))
lines.append("}")
lines.append("")

with io.open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

print("已写出 utils/qr-local.js  共 %d 个，%d bytes" % (len(keys), os.path.getsize(OUT)))
print(json.dumps({k: len(v) for k, v in data.items()}, ensure_ascii=False, indent=1))
