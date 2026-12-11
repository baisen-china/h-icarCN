"""删除 GitHub Pages 上 docs/qr/ 下已废弃的分工具二维码。

统一二维码上线后，docs/qr/ 只保留 hub.png；
旧的 10 张（earth/plates/...）若留在线上，用户可能扫到旧图，故一并删除。
"""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

API = "https://api.github.com/repos/baisen-china/h-icarCN/contents/"
BRANCH = "master"

OLD = [
    "earth", "plates", "game", "calendar", "solar",
    "jxc", "leidian", "tangshi", "math", "books",
]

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


for key in OLD:
    remote = "docs/qr/%s.png" % key
    try:
        sha = api(remote + "?ref=" + BRANCH)["sha"]
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print("SKIP %-28s (线上已不存在)" % remote)
            continue
        print("!! 读取 %s 失败: %s" % (remote, e))
        continue

    payload = {
        "message": "工具拾遗：改为统一二维码，废弃 %s" % key,
        "sha": sha,
        "branch": BRANCH,
    }
    res = api(remote, method="DELETE", body=payload)
    print("DEL %-28s commit=%s" % (remote, res["commit"]["sha"][:10]))
