"""全量同步本地工作区到远程 master。

以本地工作区为准（本地是最新版，含小程序适配/正式AppID/工具页），
把 47 个新增或内容不同的文件通过 REST API 逐文件 PUT 到 master；
远程独有的 42 个文件（PDF 书籍等）保留不动。
规避 git 在大文件 + 代理环境下 fetch/push 卡死的问题。
"""
import base64
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.request

REPO = "baisen-china/h-icarCN"
API = "https://api.github.com/repos/%s/contents/" % REPO
BRANCH = "master"
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

out = subprocess.run(["git", "credential", "fill"],
                     input="protocol=https\nhost=github.com\n\n",
                     capture_output=True, text=True).stdout
TOKEN = None
for line in out.splitlines():
    if line.startswith("password="):
        TOKEN = line.split("=", 1)[1].strip()
if not TOKEN:
    print("!! 未取到 GitHub 凭证")
    sys.exit(1)

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
HEADERS = {"Authorization": "token " + TOKEN,
           "Accept": "application/vnd.github+json", "User-Agent": "workbuddy"}


def api(url, method="GET", body=None, retries=4):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers=HEADERS, method=method)
    for i in range(retries):
        try:
            return json.loads(opener.open(req, timeout=120).read().decode())
        except Exception as e:
            if i == retries - 1:
                raise
            time.sleep(2 * (i + 1))


def blobsha(b):
    return hashlib.sha1(b"blob " + str(len(b)).encode() + b"\0" + b).hexdigest()


def main():
    # 1. 取远程当前 master 树
    commits = api("https://api.github.com/repos/%s/commits/%s" % (REPO, BRANCH))
    head_sha = commits["sha"]
    tree = api("https://api.github.com/repos/%s/git/trees/%s?recursive=1" % (REPO, head_sha))
    remote = {e["path"]: e["sha"] for e in tree["tree"] if e["type"] == "blob"}

    # 2. 枚举本地 tracked 文件，算原始字节 SHA
    files = subprocess.run(["git", "ls-files"], cwd=BASE, capture_output=True,
                           text=True).stdout.splitlines()
    local = {}
    for f in files:
        p = os.path.join(BASE, f)
        if os.path.isfile(p):
            local[f] = blobsha(open(p, "rb").read())

    need = [f for f, s in local.items() if remote.get(f) != s]
    print("待推送文件数:", len(need))
    if not need:
        print("✓ 内容已完全一致，无需推送")
        return

    # 3. 逐个 PUT（base64）
    ok, fail = 0, []
    for idx, f in enumerate(need, 1):
        p = os.path.join(BASE, f)
        content = base64.b64encode(open(p, "rb").read()).decode()
        payload = {"message": "同步本地工作区：%s" % f,
                   "content": content, "branch": BRANCH}
        # 若远程已存在该文件，需要带 sha
        if f in remote:
            payload["sha"] = remote[f]
        url = API + urllib.parse.quote(f, safe="/")
        try:
            api(url, method="PUT", body=payload)
            ok += 1
            print("  [%d/%d] ✓ %s" % (idx, len(need), f))
        except Exception as e:
            fail.append((f, str(e)))
            print("  [%d/%d] ✗ %s -> %s" % (idx, len(need), f, e))

    print("\n推送完成: 成功 %d, 失败 %d" % (ok, len(fail)))
    for f, e in fail:
        print("  失败:", f, e)

    # 4. 校验最终一致性
    commits2 = api("https://api.github.com/repos/%s/commits/%s" % (REPO, BRANCH))
    tree2 = api("https://api.github.com/repos/%s/git/trees/%s?recursive=1" %
                (REPO, commits2["sha"]))
    remote2 = {e["path"]: e["sha"] for e in tree2["tree"] if e["type"] == "blob"}
    remaining = [f for f, s in local.items() if remote2.get(f) != s]
    print("\n=== 校验 ===")
    print("远程最新 commit:", commits2["sha"][:12])
    print("本地工作区文件数:", len(local))
    print("仍不一致:", len(remaining))
    if remaining:
        for f in remaining[:20]:
            print("  ", f)


if __name__ == "__main__":
    import urllib.parse
    main_ok = True
    main()
