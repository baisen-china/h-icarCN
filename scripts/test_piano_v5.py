#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴模块 v5 验证 + 上传页埋点验证

覆盖：
  1. 工具栏合并为一行：模式 tabs | 夜间 / 设置 / 延音
  2. 页面顶部返回按钮
  3. 选曲区：四个分类 chip 常驻可见 + 「全部」，数量正确，可切换
  4. 延音踏板按模式：初级默认关，进阶 / 熟练默认开
  5. 主站 SPA「上传」页独立统计（hash 路由）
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

PORT = 9396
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


def ev(ws, expr, wait=0.3):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:400])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def shot(ws, name):
    r = ws.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
    p = os.path.join(OUT, name)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("  截图:", os.path.basename(p))


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_piano_v5_%d" % int(time.time())))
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

        # ---------- 拦截埋点上报 ----------
        ws.call("Page.addScriptToEvaluateOnNewDocument", {
            "source": """
            window.__tracked = [];
            var _f = window.fetch;
            window.fetch = function (u, o) {
              try {
                var url = String(u && u.url ? u.url : u);
                var body = o && o.body ? String(o.body) : '';
                if (url.indexOf('page_visits') >= 0 || body.indexOf('page_visits') >= 0)
                  window.__tracked.push(body);
              } catch (e) {}
              return _f.apply(this, arguments);
            };
            """
        })

        ws.call("Emulation.setDeviceMetricsOverride",
                {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})

        # ================= 1. 钢琴页面 =================
        print("\n[1] 工具栏合并 + 返回按钮")
        # 清空 localStorage，保证延音等记忆项从默认值开始
        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(1.5)
        ev(ws, "try{localStorage.clear();}catch(e){}")
        ws.call("Page.navigate", {"url": BASE + "/piano/"})
        time.sleep(2.5)

        bar = ev(ws, """(function(){
          var tb = document.querySelector('.toolbar');
          var modes = Array.prototype.map.call(tb.querySelectorAll('.mode'), function(b){return b.textContent.trim();});
          var sep = tb.querySelector('.tb-sep');
          var modeBox = tb.querySelector('.mode-tabs');
          var tools = ['themeBtn','gearBtn','pedalBtn'].map(function(id){
            var b=document.getElementById(id); var r=b.getBoundingClientRect();
            return {id:id, text:b.textContent.trim(), top:Math.round(r.top)};
          });
          var mr = modeBox.getBoundingClientRect();
          var sr = sep.getBoundingClientRect();
          var back = document.querySelector('.back-btn');
          return {modes:modes, sepText:sep.textContent.trim(),
                  modeTop:Math.round(mr.top), sepTop:Math.round(sr.top),
                  modeRight:Math.round(mr.right), sepLeft:Math.round(sr.left),
                  tools:tools, backHref: back? back.getAttribute('href'):'NULL',
                  backText: back? back.textContent.trim():'NULL',
                  sameRow: tools.every(function(t){return Math.abs(t.top-mr.top)<40;})};
        })()""")
        print("   ", json.dumps(bar, ensure_ascii=False))
        check("工具栏内含 3 个模式按钮", len(bar["modes"]) == 3, str(bar["modes"]))
        check("模式 tabs 在前、竖线分隔、工具按钮在后",
              bar["modeRight"] <= bar["sepLeft"] and bar["sepText"] == "|")
        check("模式与工具同一行", bar["sameRow"])
        check("返回按钮存在且指向首页", bar["backHref"] == "/" and "返回" in bar["backText"], bar["backText"])

        print("\n[2] 选曲区：四个分类 + 全部")
        ev(ws, "document.querySelector('.mode[data-mode=advanced]').click()")
        song = ev(ws, """(function(){
          var types = Array.prototype.map.call(document.querySelectorAll('#songSeg .cat-chip'),
              function(b){return b.textContent.replace(/\\s+/g,'');});
          var items = document.querySelectorAll('#songSeg .song-items .chip');
          var seps = Array.prototype.map.call(document.querySelectorAll('#songSeg .song-items .cat-sep'),
              function(e){return e.textContent;});
          var box = document.querySelector('#songSeg .song-items');
          var r = box.getBoundingClientRect();
          var tb = document.querySelector('#songSeg .song-types').getBoundingClientRect();
          return {types:types, itemCount:items.length, seps:seps,
                  boxH:Math.round(r.height), typeH:Math.round(tb.height),
                  scrollable: box.scrollHeight > box.clientHeight + 2,
                  typesVisible: tb.top >= 0 && tb.height>0};
        })()""")
        print("   ", json.dumps(song, ensure_ascii=False))
        check("类型 chip 含 全部 + 4 个分类", len(song["types"]) == 5, str(song["types"]))
        check("分类名称齐全", all(k in "".join(song["types"]) for k in
              ["全部", "基础练习", "入门旋律", "经典钢琴曲", "流行音乐"]))
        check("默认「全部」显示 24 首", song["itemCount"] == 24, str(song["itemCount"]))
        check("全部模式下有 4 个分类小标题", len(song["seps"]) == 4, str(song["seps"]))
        check("曲目区可滚动且不高", song["scrollable"] and song["boxH"] <= 140,
              "高 %d" % song["boxH"])

        print("\n[3] 切换分类")
        ev(ws, """(function(){
          var b=Array.prototype.find.call(document.querySelectorAll('#songSeg .cat-chip'),
            function(x){return x.textContent.indexOf('经典钢琴曲')>=0;});
          b.click();
        })()""")
        one = ev(ws, """(function(){
          var items=document.querySelectorAll('#songSeg .song-items .chip');
          return {n:items.length, names:Array.prototype.map.call(items,function(b){return b.textContent.replace(/\\u2605/g,'');})};
        })()""")
        check("经典钢琴曲 = 7 首", one["n"] == 7, str(one["names"]))
        ev(ws, """(function(){
          var b=Array.prototype.find.call(document.querySelectorAll('#songSeg .cat-chip'),
            function(x){return x.textContent.indexOf('全部')>=0;});
          b.click();
        })()""")
        alln = ev(ws, "document.querySelectorAll('#songSeg .song-items .chip').length")
        check("切回「全部」= 24 首", alln == 24, str(alln))

        print("\n[4] 延音踏板按模式")
        ped = ev(ws, """(function(){
          function st(){var b=document.getElementById('pedalBtn');return {txt:b.textContent.trim(), on:b.classList.contains('on')};}
          var out={};
          document.querySelector('.mode[data-mode=basic]').click(); out.basic=st();
          document.querySelector('.mode[data-mode=advanced]').click(); out.adv=st();
          document.querySelector('.mode[data-mode=proficient]').click(); out.pro=st();
          document.querySelector('.mode[data-mode=basic]').click(); out.basic2=st();
          return out;
        })()""")
        print("   ", json.dumps(ped, ensure_ascii=False))
        check("初级延音默认关", ped["basic"]["txt"].endswith("关") and not ped["basic"]["on"], ped["basic"]["txt"])
        check("进阶延音默认开", ped["adv"]["txt"].endswith("开") and ped["adv"]["on"], ped["adv"]["txt"])
        check("熟练延音默认开", ped["pro"]["txt"].endswith("开") and ped["pro"]["on"], ped["pro"]["txt"])
        check("切回初级恢复关", ped["basic2"]["txt"].endswith("关"), ped["basic2"]["txt"])

        print("\n[5] 手动改档位后按模式各自记忆")
        memo = ev(ws, """(function(){
          document.querySelector('.mode[data-mode=advanced]').click();
          document.getElementById('pedalBtn').click();          // 进阶手动关
          document.querySelector('.mode[data-mode=basic]').click();
          document.querySelector('.mode[data-mode=advanced]').click();
          var a=document.getElementById('pedalBtn').textContent.trim();
          document.querySelector('.mode[data-mode=proficient]').click();
          var b=document.getElementById('pedalBtn').textContent.trim();
          return {adv:a, pro:b};
        })()""")
        check("进阶手动关闭后仍保持关闭", memo["adv"].endswith("关"), memo["adv"])
        check("熟练仍为开启", memo["pro"].endswith("开"), memo["pro"])

        shot(ws, "piano-v5-工具栏与选曲.png")

        # ================= 2. 上传页埋点 =================
        print("\n[6] 主站 SPA 上传页埋点")
        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(3.0)
        home = ev(ws, """(function(){
          var out=[];
          (window.__tracked||[]).forEach(function(b){
            try{ (JSON.parse(b)||[]).forEach(function(r){out.push(r.page);}); }catch(e){}
          });
          return out;
        })()""")
        check("主站首页记为 home", "home" in home, str(home))

        # 模拟 SPA 路由切换（uni-app hash 路由）
        ev(ws, "location.hash = '#/pages/upload/upload';", wait=2.0)
        up = ev(ws, """(function(){
          var out=[];
          (window.__tracked||[]).forEach(function(b){
            try{ (JSON.parse(b)||[]).forEach(function(r){out.push(r.page);}); }catch(e){}
          });
          return out;
        })()""")
        check("切到上传页后记为 upload", "upload" in up, str(up))

        # ================= 3. 直接打开上传页 =================
        print("\n[7] 直接打开 #/pages/upload/upload")
        # 加查询参数强制整页加载（仅改 hash 不会新建文档）
        ws.call("Page.navigate", {"url": BASE + "/?fresh=1#/pages/upload/upload"})
        time.sleep(3.0)
        direct2 = ev(ws, """(function(){
          var out=[];
          (window.__tracked||[]).forEach(function(b){
            try{ (JSON.parse(b)||[]).forEach(function(r){out.push(r.page);}); }catch(e){}
          });
          return out;
        })()""")
        check("直接带 hash 打开时首条即 upload",
              direct2 and direct2[0] == "upload", str(direct2))
        check("上传页不重复记 home", direct2.count("home") == 0, str(direct2))

        print("\n" + "=" * 46)
        print("通过 %d 项，失败 %d 项" % (ok, fail))
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    main()
