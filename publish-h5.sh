#!/usr/bin/env bash
# 发布井盖龙虎榜 H5 到 GitHub Pages（docs/ 目录）
# 1) HBuilderX：发行 → 网站-H5（SSR 发行也行，取 client 子目录），产物位于 unpackage/dist/build/web/client
# 2) 运行 bash publish-h5.sh，复制产物到 docs/，同时把审核后台 admin-web/ 复制到 docs/admin/
# 3) git add docs && git commit && git push，GitHub Pages（源：main /docs）即生效
set -e

SRC="unpackage/dist/build/web/client"
# 兼容两种发行结构：SSR 发行取 client 子目录，普通发行直接在 web/ 下
if [ ! -d "$SRC" ]; then
  SRC="unpackage/dist/build/web"
fi
ADMIN_SRC="admin-web"
DST="docs"

if [ ! -d "$SRC" ]; then
  echo "[错误] 未找到构建产物：$SRC"
  echo "请先在 HBuilderX 中「发行 → 网站-H5」。"
  exit 1
fi

mkdir -p "$DST"

# 清理旧的 H5 资源（保留 admin、earth、plates、game、calendar、solar、jxc、leidian、tangshi、math、books、piano、track.js、download、CNAME、.nojekyll），避免残留过期哈希文件
find "$DST" -mindepth 1 -maxdepth 1 ! -name 'admin' ! -name 'earth' ! -name 'plates' ! -name 'areas' ! -name 'game' ! -name 'calendar' ! -name 'solar' ! -name 'jxc' ! -name 'leidian' ! -name 'tangshi' ! -name 'sanzijing' ! -name 'bishun' ! -name 'baijiaxing' ! -name 'ganzhi' ! -name 'element' ! -name 'quantangshi' ! -name 'songci' ! -name 'math' ! -name 'books' ! -name 'piano' ! -name 'about' ! -name 'story' ! -name 'images' ! -name 'track.js' ! -name 'download' ! -name 'CNAME' ! -name '.nojekyll' -exec rm -rf {} + 2>/dev/null || true

echo "正在复制 $SRC → $DST ..."
cp -r "$SRC"/. "$DST"/

echo "正在复制审核后台 $ADMIN_SRC → $DST/admin ..."
mkdir -p "$DST/admin"
rm -rf "$DST/admin"/*
cp -r "$ADMIN_SRC"/. "$DST/admin"/

echo "正在复制 3D 地球页面 deploy → $DST/earth ..."
mkdir -p "$DST/earth"
rm -rf "$DST/earth"/*
cp -r deploy/. "$DST/earth"/
# 这几个页面单独发布到根路径，不重复放进 earth 子目录
rm -rf "$DST/earth/game" "$DST/earth/plates" "$DST/earth/calendar" "$DST/earth/solar" "$DST/earth/jxc" "$DST/earth/leidian" "$DST/earth/tangshi" "$DST/earth/sanzijing" "$DST/earth/bishun" "$DST/earth/baijiaxing" "$DST/earth/ganzhi" "$DST/earth/element" "$DST/earth/quantangshi" "$DST/earth/songci" "$DST/earth/math" "$DST/earth/piano" "$DST/earth/download" "$DST/earth/story"

echo "正在复制车牌查询页 deploy/plates → $DST/plates ..."
mkdir -p "$DST/plates"
rm -rf "$DST/plates"/*
cp -r deploy/plates/. "$DST/plates"/

echo "正在复制县级行政区查询页 deploy/areas → $DST/areas ..."
mkdir -p "$DST/areas"
rm -rf "$DST/areas"/*
cp -r deploy/areas/. "$DST/areas"/

echo "正在复制码头枪战游戏 deploy/game → $DST/game ..."
mkdir -p "$DST/game"
rm -rf "$DST/game"/*
cp -r deploy/game/. "$DST/game"/

echo "正在复制中华万年历 deploy/calendar → $DST/calendar ..."
mkdir -p "$DST/calendar"
rm -rf "$DST/calendar"/*
cp -r deploy/calendar/. "$DST/calendar"/

echo "正在复制二十四节气 deploy/solar → $DST/solar ..."
mkdir -p "$DST/solar"
rm -rf "$DST/solar"/*
cp -r deploy/solar/. "$DST/solar"/

echo "正在复制进销存落地页 deploy/jxc → $DST/jxc ..."
mkdir -p "$DST/jxc"
rm -rf "$DST/jxc"/*
cp -r deploy/jxc/. "$DST/jxc"/

echo "正在复制雷霆空战 → $DST/leidian ..."
mkdir -p "$DST/leidian"
rm -rf "$DST/leidian"/*
cp -r deploy/leidian/. "$DST/leidian"/

echo "正在复制诗词学习 → $DST/tangshi ..."
mkdir -p "$DST/tangshi"
rm -rf "$DST/tangshi"/*
cp -r deploy/tangshi/. "$DST/tangshi"/

echo "正在复制三字经全篇 → $DST/sanzijing ..."
mkdir -p "$DST/sanzijing"
rm -rf "$DST/sanzijing"/*
cp -r deploy/sanzijing/. "$DST/sanzijing"/

echo "正在复制汉字笔顺 → $DST/bishun ..."
mkdir -p "$DST/bishun"
# 只覆盖页面脚本，保留 docs/bishun/data（30MB 字库）与 node_modules
cp -f deploy/bishun/index.html "$DST/bishun/index.html"
cp -f deploy/bishun/hanzi-pinyin.js "$DST/bishun/hanzi-pinyin.js"

echo "正在复制百家姓 → $DST/baijiaxing ..."
mkdir -p "$DST/baijiaxing"
rm -rf "$DST/baijiaxing"/*
cp -r deploy/baijiaxing/. "$DST/baijiaxing/"

echo "正在复制天干地支甲子 → $DST/ganzhi ..."
mkdir -p "$DST/ganzhi"
rm -rf "$DST/ganzhi"/*
cp -r deploy/ganzhi/. "$DST/ganzhi/"

echo "正在复制元素周期表 → $DST/element ..."
mkdir -p "$DST/element"
rm -rf "$DST/element"/*
cp -r deploy/element/. "$DST/element"/

echo "正在复制全唐诗 → $DST/quantangshi ..."
mkdir -p "$DST/quantangshi"
rm -rf "$DST/quantangshi"/*
cp -r deploy/quantangshi/. "$DST/quantangshi"/

echo "正在复制宋词·花间集·南唐二主 → $DST/songci ..."
mkdir -p "$DST/songci"
rm -rf "$DST/songci"/*
cp -r deploy/songci/. "$DST/songci"/

echo "正在复制幼儿加减法练习 → $DST/math ..."
mkdir -p "$DST/math"
rm -rf "$DST/math"/*
cp -r deploy/math/. "$DST/math"/

echo "正在复制钢琴练习 → $DST/piano ..."
mkdir -p "$DST/piano"
rm -rf "$DST/piano"/*
cp -r deploy/piano/. "$DST/piano"/
echo "正在复制关于我们 → $DST/about ..."
mkdir -p "$DST/about"
rm -rf "$DST/about"/*
cp -r deploy/about/. "$DST/about"/

echo "正在复制少儿故事屋 → $DST/story ..."
mkdir -p "$DST/story"
rm -rf "$DST/story"/*
cp -r deploy/story/. "$DST/story"/
# 安装包较大（约 49MB），源 zip 放在 C:/c，发布时复制到 download 目录
echo "正在复制进销存安装包 → $DST/download ..."
mkdir -p "$DST/download"
cp -f "C:/c/中国人的进销存系统.zip" "$DST/download/jxc-system.zip"

echo "正在复制友情链接增强脚本 → $DST/friend-links.js ..."
cp deploy/site/friend-links.js "$DST/friend-links.js"
echo "正在复制访问埋点脚本 → $DST/track.js ..."
cp deploy/track.js "$DST/track.js"
echo "正在复制首页增强脚本 → $DST/home-enhance.js ..."
cp deploy/site/home-enhance.js "$DST/home-enhance.js"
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
s = s.replace('</body>', block, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('  已注入带版本戳的增强脚本引用')
PYEOF

printf 'h-icar.cn' > "$DST/CNAME"
touch "$DST/.nojekyll"

echo "[完成] 已发布到 $DST/"
echo "  公开站点：https://h-icar.cn/"
echo "  审核后台：https://h-icar.cn/admin/"
echo "接下来执行：git add docs && git commit -m 'deploy h5' && git push"
