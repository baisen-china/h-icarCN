#!/usr/bin/env bash
# 发布井盖龙虎榜 H5 与各工具页到 GitHub Pages（docs/ 目录）
#
# 构建产物：uni CLI 输出在 dist/build/h5
#   npx uni build -p h5        （或 HBuilderX：发行 → 网站-H5）
# 发布：bash publish-h5.sh
#   —— 复制产物到 docs/，把后台复制到 docs/admin/，把 deploy/ 各工具页分发到对应子目录
# 提交：git add docs && git commit -m '...' && git push   （GitHub Pages 源：master /docs）
#
# 彩排（不改动 docs）：复制一份 docs 再指定发布目标
#   cp -a docs .tmp-rehearsal-docs && PUBLISH_DST=.tmp-rehearsal-docs bash publish-h5.sh
#
# 设计原则（2026-12-25 重构）：
#   1. 工具页一律「非破坏式」同步：只新增/更新，绝不删除；源文件较新才覆盖
#      （旧版是 rm -rf 后整目录拷贝，会把 docs 里较新的 sw.js/数据回滚）
#   2. 3D 地球页以 deploy/earth 为源，绝不使用 deploy/index.html
#      （deploy/index.html 是 H5 外壳的遗留副本，曾会把地球首页覆盖成井盖 App）
#   3. 只有可再生的构建产物（docs 根下的 index.html / assets / static）会被清理重建
set -e

# --- 定位构建产物：优先 dist/build/h5（当前真实输出），其余为历史兼容 ---
SRC=""
for cand in "dist/build/h5" "unpackage/dist/build/web/client" "unpackage/dist/build/web"; do
  if [ -f "$cand/index.html" ]; then SRC="$cand"; break; fi
done

DST="${PUBLISH_DST:-docs}"

if [ -z "$SRC" ]; then
  echo "[错误] 未找到 H5 构建产物（期望 dist/build/h5/index.html）"
  echo "请先构建：npx uni build -p h5   （或 HBuilderX：发行 → 网站-H5）"
  exit 1
fi

if [ "$SRC" != "dist/build/h5" ]; then
  echo "[警告] 使用的是备用产物目录：$SRC"
  echo "       该目录可能已过期（dist/build/h5 才是当前构建输出），发布前请确认内容是否为最新。"
fi

echo "产物来源：$SRC"
echo "发布目标：$DST"

# 增量同步：只新增/更新，绝不删除
#   - 内容完全相同 → 跳过
#   - 仅换行符不同（deploy 里多为 CRLF，docs 为 LF）→ 跳过，避免制造无意义 diff
#   - 内容真不同 → 仅当源文件较新才覆盖（防止把 docs 里更新的数据回滚）
sync_tree() { # $1=源目录  $2=目标目录
  local src="$1" dst="$2" n=0 f rel tgt
  if [ ! -d "$src" ]; then echo "  [跳过] 源不存在：$src"; return 0; fi
  mkdir -p "$dst"
  while IFS= read -r f; do
    rel="${f#$src/}"
    tgt="$dst/$rel"
    if [ -f "$tgt" ]; then
      cmp -s "$f" "$tgt" && continue
      diff --strip-trailing-cr -q "$f" "$tgt" >/dev/null 2>&1 && continue
      [ "$f" -nt "$tgt" ] || continue
    fi
    mkdir -p "$(dirname "$tgt")"
    cp -f "$f" "$tgt"
    n=$((n+1))
  done < <(find "$src" -type f ! -name '*.py' ! -name '*.pyc' ! -name '.DS_Store')
  echo "  $dst ← 更新 $n 个文件"
}

# 单文件投放：同样跳过"完全相同/仅换行符不同"，源较新才覆盖
put_file() { # $1=源文件  $2=目标文件
  if [ ! -f "$1" ]; then echo "  [跳过] 源不存在：$1"; return 0; fi
  if [ -f "$2" ]; then
    cmp -s "$1" "$2" && return 0
    diff --strip-trailing-cr -q "$1" "$2" >/dev/null 2>&1 && return 0
    [ "$1" -nt "$2" ] || return 0
  fi
  mkdir -p "$(dirname "$2")"
  cp -f "$1" "$2"
}

mkdir -p "$DST"

# ---------- 1. 清理可再生的 H5 资源 ----------
# 保留：工具页子目录、后台、二维码、SEO 文件、埋点与增强脚本、下载、CNAME/.nojekyll
# 故意不保留：assets / static（本次构建产物覆盖）、index.html（重新生成）
find "$DST" -mindepth 1 -maxdepth 1 ! -name 'admin' ! -name 'earth' ! -name 'plates' ! -name 'areas' ! -name 'game' ! -name 'calendar' ! -name 'solar' ! -name 'sun' ! -name 'jxc' ! -name 'leidian' ! -name 'tangshi' ! -name 'sanzijing' ! -name 'bishun' ! -name 'baijiaxing' ! -name 'ganzhi' ! -name 'element' ! -name 'quantangshi' ! -name 'songci' ! -name 'math' ! -name 'books' ! -name 'piano' ! -name 'about' ! -name 'story' ! -name 'images' ! -name 'qr' ! -name 'track.js' ! -name 'friend-links.js' ! -name 'home-enhance.js' ! -name 'download' ! -name 'favicon.ico' ! -name 'robots.txt' ! -name 'sitemap.xml' ! -name 'CNAME' ! -name '.nojekyll' -exec rm -rf {} + 2>/dev/null || true

# ---------- 2. H5 主站 ----------
echo "正在复制 $SRC → $DST ..."
cp -r "$SRC"/. "$DST"/

# ---------- 3. 审核后台（deploy/admin 与 admin-web 取较新者，不删除 sw.js）----------
echo "正在同步审核后台 → $DST/admin ..."
sync_tree "admin-web" "$DST/admin"
sync_tree "deploy/admin" "$DST/admin"

# ---------- 4. 3D 地球页（源必须是 deploy/earth）----------
echo "正在同步 3D 地球页 → $DST/earth ..."
mkdir -p "$DST/earth"
put_file "deploy/earth/index.html" "$DST/earth/index.html"
put_file "deploy/earth/sw.js"      "$DST/earth/sw.js"
put_file "deploy/app.js"           "$DST/earth/app.js"
sync_tree "deploy/data" "$DST/earth/data"
sync_tree "deploy/img"  "$DST/earth/img"
sync_tree "deploy/site" "$DST/earth/site"

# ---------- 5. 各工具页 ----------
echo "正在同步工具页 ..."
for t in plates areas game calendar solar sun jxc leidian tangshi sanzijing \
         baijiaxing ganzhi element quantangshi songci math piano about story books; do
  sync_tree "deploy/$t" "$DST/$t"
done

# 汉字笔顺体积大：只覆盖页面脚本，保留 data 字库与依赖
if [ -d "deploy/bishun" ]; then
  echo "  同步 bishun（仅页面脚本，保留字库）"
  mkdir -p "$DST/bishun"
  put_file "deploy/bishun/index.html" "$DST/bishun/index.html"
  put_file "deploy/bishun/hanzi-pinyin.js" "$DST/bishun/hanzi-pinyin.js"
fi

# ---------- 6. 下载区（安装包源缺失则跳过，不中断）----------
if [ -f "C:/c/中国人的进销存系统.zip" ]; then
  echo "正在复制进销存安装包 → $DST/download ..."
  mkdir -p "$DST/download"
  cp -f "C:/c/中国人的进销存系统.zip" "$DST/download/jxc-system.zip"
else
  echo "[跳过] 未找到 C:/c/中国人的进销存系统.zip，保留 $DST/download 现有内容"
fi

# ---------- 7. 全站脚本 ----------
echo "正在复制友情链接增强脚本 → $DST/friend-links.js ..."
put_file "deploy/site/friend-links.js" "$DST/friend-links.js"
echo "正在复制访问埋点脚本 → $DST/track.js ..."
put_file "deploy/track.js" "$DST/track.js"
echo "正在复制首页增强脚本 → $DST/home-enhance.js ..."
put_file "deploy/site/home-enhance.js" "$DST/home-enhance.js"

# 注入脚本引用（若 index.html 尚未包含）。
# 用带时间戳的动态注入方式绕过浏览器缓存：
# GitHub Pages 对静态资源返回 Cache-Control: max-age=600，移动端浏览器
# （尤其微信/APP 内置浏览器）缓存更顽固，会导致手机端长期跑旧版脚本。
python - "$DST/index.html" <<'PYEOF'
import sys, re, io
p = sys.argv[1]
s = io.open(p, encoding='utf-8').read()
# 先清掉旧的静态引用
s = re.sub(r'\s*<script src="/(friend-links|home-enhance)\.js[^"]*"></script>', '', s)
block = '''<script>
		// 增强脚本加时间戳强制绕过浏览器缓存（移动端缓存更顽固）
		(function () {
			var v = Date.now();
			var list = ['/friend-links.js', '/home-enhance.js'];
			for (var i = 0; i < list.length; i++) {
				var sc = document.createElement('script');
				sc.src = list[i] + '?v=' + v;
				sc.async = false;
				document.head.appendChild(sc);
			}
		})();
	</script>
</body>'''
if '增强脚本加时间戳强制绕过浏览器缓存' not in s:
    s = s.replace('</body>', block, 1)
    io.open(p, 'w', encoding='utf-8').write(s)
    print('  已注入带版本戳的增强脚本引用')
else:
    print('  首页已含增强脚本注入，跳过')
PYEOF

printf 'h-icar.cn' > "$DST/CNAME"
touch "$DST/.nojekyll"

echo "[完成] 已发布到 $DST/"
echo "  公开站点：https://h-icar.cn/"
echo "  审核后台：https://h-icar.cn/admin/"
echo "  3D 地球：https://h-icar.cn/earth/"

if [ "$DST" = "docs" ]; then
  if command -v git >/dev/null 2>&1 && git -C . rev-parse --git-dir >/dev/null 2>&1; then
    echo ""
    echo "本次 docs/ 改动（提交前请先看清单）："
    git status --short docs | head -60
  fi
  echo "接下来执行：git add docs && git commit -m 'deploy h5' && git push"
else
  echo "（本次为彩排，发布目标是 $DST，未改动 docs/，无需提交）"
fi
