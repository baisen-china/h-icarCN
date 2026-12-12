import base64
import io
import json
import os
import subprocess
import sys
import urllib.request

API = "https://api.github.com/repos/baisen-china/h-icarCN/contents/"
BRANCH = "master"
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QR_DIR = os.path.join(BASE, "docs", "qr")

out = subprocess.run(
    ["git", "credential", "fill"],
    input="protocol=https\nhost=github.com\n\n",
    capture_output=True, text=True,
).stdout
token = None
for line in out.splitlines():
    if line.startswith("password="):
        token = line.split("=", 1)[1].strip()
if not token:
    print("!! 未取到 GitHub 凭证")
    sys.exit(1)

# 绕过本机坏代理
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def api(path, method="GET", body=None):
    headers = {
        "Authorization": "token " + token,
        "Accept": "application/vnd.github+json",
        "User-Agent": "workbuddy",
    }
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(
        API + path, data=data, headers=headers, method=method
    )
    with opener.open(req, timeout=180) as r:
        return json.loads(r.read().decode())


files = sorted(f for f in os.listdir(QR_DIR) if f.endswith(".png"))
print("待上传 %d 个二维码到 docs/qr/" % len(files))

for fn in files:
    remote = "docs/qr/" + fn
    local = os.path.join(QR_DIR, fn)
    with open(local, "rb") as f:
        content = base64.b64encode(f.read()).decode("ascii")

    try:
        old_sha = api(remote + "?ref=" + BRANCH)["sha"]
    except urllib.error.HTTPError as e:
        if e.code != 404:
            print("!! 读取 %s 失败: %s" % (remote, e))
            continue
        old_sha = None

    payload = {
        "message": "工具拾遗：新增 %s（小程序引导页二维码）" % fn,
        "content": content,
        "branch": BRANCH,
    }
    if old_sha:
        payload["sha"] = old_sha

    res = api(remote, method="PUT", body=payload)
    print(
        "OK %-28s commit=%s blob=%s %s"
        % (
            remote,
            res["commit"]["sha"][:10],
            res["content"]["sha"][:12],
            "(更新)" if old_sha else "(新增)",
        )
    )
