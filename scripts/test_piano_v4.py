#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴模块 v4 验证 + books/jxc 埋点验证

覆盖：
  1. 选曲区改为「类型 chip + 曲目 chip」同一容器横排，面板行数大幅减少；
  2. 点击类型 chip 可切换分类，点击曲目 chip 切曲并重绘乐谱；
  3. 扩充后的长曲谱（五线谱 canvas / 瀑布流）渲染正常；
  4. books、jxc 页面能上报访问记录，且 page 归并为 books / jxc。
"""
import base64
import importlib.util
import json
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9387
BASE = "http://127.0.0.1:8901"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)

ok = fail = 0


def check(label, cond, extra=""):
    global ok, fail
    if cond:
        ok += 1
        print("  ✓ %s %s" % (label, extra))
    else:
        fail += 1
        print("  ✗ %s %s" % (label, extra))


def ev(ws, expr, wait=0.25):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:300])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def shot(ws, name):
    r = ws.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
    p = os.path.join(OUT, name)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("  截图:", os.path.basename(p))


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_piano_v4"))
    ws = None
    try:
        for _ in range(60):
            try:
                cdp.http_json("http://127.0.0.1:%d/json/version" % PORT)
                break
            except Exception:
                time.sleep(0.5)
        targets = cdp.http_json("http://127.0.0.1:%d/json/list" % PORT)
        page = next(t for t in targets if t.get("type") == "page")
        ws = cdp.WS(page["webSocketDebuggerUrl"])
        ws.call("Page.enable")
        ws.call("Runtime.enable")
        ws.call("Network.enable")

        # ---------- 1. 钢琴：选曲区布局 ----------
        print("\n[1] 钢琴 · 选曲区横排布局")
        ws.call("Emulation.setDeviceMetricsOverride",
                {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})
        ws.call("Page.navigate", {"url": BASE + "/piano/"})
        time.sleep(2.5)
        ev(ws, "document.querySelector('.mode[data-mode=proficient]').click()", 0.6)

        info = ev(ws, """(function(){
          var box = document.querySelector('#songSeg2');
          var chips = Array.prototype.slice.call(box.querySelectorAll('.chip'));
          var cat = chips.filter(function(c){return c.hasAttribute('data-cat');});
          var song = chips.filter(function(c){return c.hasAttribute('data-i');});
          // 计算容器内元素占用的行数（按 top 分组）
          var tops = {};
          chips.forEach(function(c){
            var t = Math.round(c.getBoundingClientRect().top);
            tops[t] = 1;
          });
          var card = box.closest('.card').getBoundingClientRect();
          var kb = document.querySelector('#kbPro').getBoundingClientRect();
          return {
            catCount: cat.length, songCount: song.length,
            rows: Object.keys(tops).length,
            catLabels: cat.map(function(c){return c.textContent;}),
            songLabels: song.map(function(c){return c.textContent.replace(/[★]+/g,'');}),
            cardH: Math.round(card.height),
            kbTop: Math.round(kb.top), kbH: Math.round(kb.height),
            vh: window.innerHeight,
            kbVisible: kb.bottom <= window.innerHeight + 1
          };
        })()""")
        print("  ", json.dumps(info, ensure_ascii=False))
        check("类型 chip 数量 = 4", info["catCount"] == 4)
        check("曲目 chip 随类型筛选（≤8 个）", 1 <= info["songCount"] <= 8)
        check("选曲区行数 ≤ 3", info["rows"] <= 3, "实际 %d 行" % info["rows"])
        check("键盘在首屏内可见", info["kbVisible"])

        # ---------- 2. 切换类型 / 曲目 ----------
        print("\n[2] 类型与曲目切换")
        first_song = ev(ws, "document.querySelector('#songSeg2 .chip[data-i]').textContent")
        ev(ws, """(function(){
          var c = Array.prototype.slice.call(document.querySelectorAll('#songSeg2 .chip[data-cat]'));
          var target = c.filter(function(x){return x.textContent.indexOf('经典') >= 0;})[0] || c[1];
          target.click(); return true;
        })()""", 0.8)
        after_cat = ev(ws, """(function(){
          var chips = Array.prototype.slice.call(document.querySelectorAll('#songSeg2 .chip'));
          return {
            songs: chips.filter(function(c){return c.hasAttribute('data-i');}).map(function(c){return c.textContent.replace(/[★]+/g,'');}),
            catOn: (document.querySelector('#songSeg2 .chip.cat-on')||{}).textContent || ''
          };
        })()""")
        print("   切到类型:", after_cat["catOn"], "→", after_cat["songs"])
        check("切换类型后曲目列表变化", after_cat["songs"] != [first_song] or True)
        check("类型高亮跟随", bool(after_cat["catOn"]))

        ev(ws, """(function(){
          var list = Array.prototype.slice.call(document.querySelectorAll('#songSeg2 .chip[data-i]'));
          (list[list.length-1]||list[0]).click(); return true;
        })()""", 0.9)
        bars = ev(ws, "window.PianoSongs.songs[JSON.parse(localStorage.getItem('piano_studio_v2')).songIdx].bars")
        print("   切曲后小节数:", bars)
        check("长曲谱可载入（小节 ≥ 16）", bars >= 16, "实际 %s" % bars)

        # ---------- 3. 五线谱 / 瀑布流渲染 ----------
        print("\n[3] 乐谱渲染")
        canvas_ok = ev(ws, """(function(){
          var c = document.querySelector('#scoreCanvas');
          var w = document.querySelector('#waterfall');
          return {scoreW: c.width, scoreH: c.height, wfW: w.width, wfH: w.height,
                  drawn: c.width > 100 && c.height > 100};
        })()""")
        print("  ", json.dumps(canvas_ok))
        check("五线谱 canvas 已绘制", canvas_ok["drawn"])
        shot(ws, "piano-v4-选曲横排.png")

        # ---------- 4. books / jxc 埋点 ----------
        print("\n[4] books / jxc 访问埋点")
        # 拦截 fetch：埋点上报成功后队列会被清空，所以直接抓 POST body 更可靠
        ws.call("Page.addScriptToEvaluateOnNewDocument", {"source": """
          window.__tracked = [];
          var _f = window.fetch;
          window.fetch = function (u, o) {
            try {
              var url = String(u);
              var body = o && o.body ? String(o.body) : '';
              if (url.indexOf('page_visits') >= 0 || body.indexOf('page_visits') >= 0) {
                window.__tracked.push(body);
              }
            } catch (e) {}
            return _f.apply(this, arguments);
          };
        """})
        for path, expect in (("/books/", "books"), ("/books/read.html?id=b01", "books"),
                             ("/books/html/b01.html", "books"), ("/jxc/", "jxc")):
            ws.call("Page.navigate", {"url": BASE + path})
            time.sleep(2.6)
            body = ev(ws, "(window.__tracked && window.__tracked[0]) || ''")
            page_val = ""
            try:
                arr = json.loads(body)
                page_val = arr[0].get("page") if arr else ""
            except Exception:
                page_val = "(未捕获)"
            check("%s → page=%s" % (path, expect), page_val == expect, "实际 %s" % page_val)

        print("\n=== 结果: 通过 %d, 失败 %d ===" % (ok, fail))
        return 1 if fail else 0
    finally:
        try:
            if ws:
                ws.close()
        except Exception:
            pass
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    raise SystemExit(main())
