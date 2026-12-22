"""把本地工作区相对远程 master 的文件差异，通过 GitHub REST API 推送到 master。

背景：仓库含大体积二进制（mp3/大 html），git fetch/push 的 index-pack 在本机代理下会失败，
因此改走 REST API 逐文件 PUT（base64），逐个提交。
"""
import base64
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

REPO = "baisen-china/h-icarCN"
API = "https://api.github.com/repos/%s/contents/" % REPO
BRANCH = "master"
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def get_token():
    out = subprocess.run(
        ["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n",
        capture_output=True, text=True,
    ).stdout
    for line in out.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1].strip()
    return None


TOKEN = get_token()
if not TOKEN:
    print("!! 未取到 GitHub 凭证")
    sys.exit(1)

opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def api(path, method="GET", body=None, raw=False, retries=4):
    headers = {
        "Authorization": "token " + TOKEN,
        "Accept": "application/vnd.github+json",
        "User-Agent": "workbuddy",
    }
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"

    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
            with opener.open(req, timeout=600) as r:
                buf = r.read()
                return buf if raw else json.loads(buf.decode())
        except Exception as e:
            last_err = e
            if attempt < retries - 1:
                print("     重试 %d/%d (%s)" % (attempt + 1, retries - 1, type(e).__name__))
                continue
    raise last_err


def remote_sha(path):
    try:
        return api(path + "?ref=" + BRANCH)["sha"]
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def remote_tree():
    """拉取远程 master 的完整 tree，path -> blob sha"""
    import json as _json
    url = "https://api.github.com/repos/%s/git/trees/master?recursive=1" % REPO
    last_err = None
    for attempt in range(4):
        try:
            with opener.open(urllib.request.Request(url, headers={
                "Authorization": "token " + TOKEN,
                "Accept": "application/vnd.github+json",
                "User-Agent": "workbuddy",
            }), timeout=300) as r:
                data = _json.loads(r.read().decode())
            return {e["path"]: e["sha"] for e in data["tree"] if e["type"] == "blob"}
        except Exception as e:
            last_err = e
            if attempt < 3:
                print("     tree 重试 %d/3 (%s)" % (attempt + 1, type(e).__name__))
                time.sleep(2 + attempt * 2)
    raise last_err


TREE = {}


def put_file(rel, local_abs):
    """上传单个文件；内容未变化则跳过"""
    with open(local_abs, "rb") as f:
        raw = f.read()

    # 用 --no-filters 计算 blob sha，与 GitHub 的 blob sha 可直接比较
    new_blob = subprocess.run(
        ["git", "hash-object", "--no-filters", local_abs],
        capture_output=True, text=True,
    ).stdout.strip()

    old_sha = TREE.get(rel)
    if old_sha and old_sha == new_blob:
        return "skip"

    payload = {
        "message": "同步本地改动：%s" % rel,
        "content": base64.b64encode(raw).decode("ascii"),
        "branch": BRANCH,
    }
    if old_sha:
        payload["sha"] = api(rel + "?ref=" + BRANCH)["sha"]
    res = api(rel, method="PUT", body=payload)
    return "commit=%s" % res["commit"]["sha"][:10]


def main():
    # 待推送清单由参数给出
    files = sys.argv[1:]
    if not files:
        print("用法: python push_files.py <相对路径> ...")
        sys.exit(1)

    global TREE
    TREE = remote_tree()

    ok = skip = fail = 0
    for rel in files:
        local_abs = os.path.join(BASE, rel.replace("/", os.sep))
        if not os.path.isfile(local_abs):
            print("!! 缺失 %s" % rel)
            fail += 1
            continue
        try:
            r = put_file(rel, local_abs)
        except Exception as e:
            print("!! 失败 %s -> %s" % (rel, e))
            fail += 1
            continue
        if r == "skip":
            print("SKIP %-46s (内容一致)" % rel)
            skip += 1
        else:
            print("OK   %-46s %s" % (rel, r))
            ok += 1

    print("\n推送完成: 提交 %d, 跳过 %d, 失败 %d" % (ok, skip, fail))
    sys.exit(1 if fail else 0)


if __name__ == "__main__":
    main()
