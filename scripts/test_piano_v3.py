#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴模块 v3 专项验证：延音释放、全屏策略、进阶停止/重来/示范声、曲库分组"""
import base64
import importlib.util
import json
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9385
URL = "http://127.0.0.1:8901/piano/"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)


def ev(ws, expr, wait=0.25):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:400])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def shot(ws, name, viewport_only=False):
    r = ws.call("Page.captureScreenshot", {"format": "png",
                                            "captureBeyondViewport": not viewport_only})
    p = os.path.join(OUT, name)
    with open(p, "wb") as f:
        f.write(base64.b64decode(r["data"]))
    print("  截图:", os.path.basename(p))


def metrics(ws, w, h, mobile=False):
    ws.call("Emulation.setDeviceMetricsOverride", {
        "width": w, "height": h, "deviceScaleFactor": 1, "mobile": mobile
    })


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_piano_v3"))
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
        metrics(ws, 1440, 900)
        ws.call("Page.navigate", {"url": URL})
        time.sleep(1.2)
        ev(ws, "localStorage.clear(); location.reload();", wait=1.5)

        print("=== 1. 延音踏板多次开关压力测试 ===")
        print("  API 交叉:", ev(ws, """(function(){
          var A = window.PianoAudio;
          for (var i=0;i<12;i++) { A.pedalOn(); A.noteOn(60+i); A.noteOff(60+i); A.demo(72+i); A.pedalOff(); }
          A.allOff();
          return JSON.stringify(A.debugState());
        })()"""))
        print("  键盘/空格:", ev(ws, """(function(){
          for (var i=0;i<8;i++) {
            document.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}));
            document.dispatchEvent(new KeyboardEvent('keydown',{key:'q',bubbles:true}));
            document.dispatchEvent(new KeyboardEvent('keyup',{key:'q',bubbles:true}));
            document.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',key:' ',bubbles:true}));
          }
          return JSON.stringify({audio:PianoAudio.debugState(), btn:document.getElementById('pedalBtn').textContent});
        })()"""))
        print("  按钮连点:", ev(ws, """(function(){
          var b=document.getElementById('pedalBtn');
          for (var i=0;i<11;i++) b.click();
          var on = JSON.stringify({audio:PianoAudio.debugState(), btn:b.textContent});
          b.click();
          return JSON.stringify({afterOdd:on, afterEven:JSON.stringify({audio:PianoAudio.debugState(), btn:b.textContent})});
        })()"""))

        print("=== 2. 曲库分组（经典钢琴 + 流行音乐）===")
        print(ev(ws, """JSON.stringify({
          songs: PianoSongs.songs.length,
          cats: Array.from(document.querySelectorAll('#songSeg .cat-sep')).map(e=>e.textContent),
          newSongs: PianoSongs.songs.slice(11).map(s=>s.name)
        })"""))
        ev(ws, """document.querySelector('.mode[data-mode="advanced"]').click()""", wait=0.4)
        shot(ws, "piano-v3-01-songlib.png")

        print("=== 3. 进阶：开始 / 停止 / 重来 ===")
        ev(ws, """(function(){
          document.querySelector('#songSeg .chip[data-i="0"]').click();
          document.getElementById('advStart').click();
        })()""", wait=0.7)
        print("  开始:", ev(ws, """JSON.stringify({status:document.getElementById('advStatus').textContent,
          startDisabled:document.getElementById('advStart').disabled,
          stopDisabled:document.getElementById('advStop').disabled})"""))
        print("  停止:", ev(ws, """(function(){document.getElementById('advStop').click();
          return JSON.stringify({status:document.getElementById('advStatus').textContent,
            startDisabled:document.getElementById('advStart').disabled,
            stopDisabled:document.getElementById('advStop').disabled,
            audio:PianoAudio.debugState()});})()""", wait=0.2))
        print("  按错留标记后重来:", ev(ws, """(function(){
          document.getElementById('advStart').click();
          return 'started';
        })()""", wait=2.0))
        ev(ws, """(function(){
          var k=document.querySelector('#kbAdv .key[data-midi="65"]');
          k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:77}));
          k.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:77}));
          document.getElementById('advStop').click();
          document.getElementById('advRetry').click();
          return 'reset';
        })()""", wait=1.8)
        print("  重来后:", ev(ws, """JSON.stringify({status:document.getElementById('advStatus').textContent,
          hit:document.getElementById('advHit').textContent, bad:document.getElementById('advBad').textContent,
          marks:document.querySelectorAll('#kbAdv .mark.ok, #kbAdv .mark.bad').length,
          startDisabled:document.getElementById('advStart').disabled,
          stopDisabled:document.getElementById('advStop').disabled})"""))

        print("=== 4. 进阶示范声 ===")
        print(ev(ws, """(function(){
          window.__demoCount=0;
          var old=PianoAudio.demo;
          PianoAudio.demo=function(m,v){window.__demoCount++; return old(m,v);};
          document.getElementById('advDemo').click();
          document.getElementById('advDemo').dispatchEvent(new Event('change'));
          document.getElementById('advStart').click();
          return JSON.stringify({checked:document.getElementById('advDemo').checked, saved:JSON.parse(localStorage.getItem('piano_studio_v2')).advDemo});
        })()""", wait=2.6))
        print("  示范声触发:", ev(ws, """JSON.stringify({demoCount:window.__demoCount, status:document.getElementById('advStatus').textContent})"""))
        ev(ws, """document.getElementById('advStop').click()""")

        print("=== 5. 移动端横屏全屏：乐谱 + 键盘 ===")
        ws.call("Emulation.setUserAgentOverride", {"userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"})
        metrics(ws, 844, 390, mobile=True)
        time.sleep(0.5)
        metrics(ws, 390, 844, mobile=True)
        time.sleep(0.4)
        print("  竖屏入口:", ev(ws, """JSON.stringify({fsBtn:getComputedStyle(document.getElementById('fsBtn')).display})"""))
        ev(ws, """document.getElementById('fsBtn').click()""", wait=0.3)
        print("  竖屏点击不进入:", ev(ws, """document.getElementById('fsOverlay').style.display"""))
        metrics(ws, 844, 390, mobile=True)
        time.sleep(0.4)
        print("  横屏入口:", ev(ws, """JSON.stringify({fsBtn:getComputedStyle(document.getElementById('fsBtn')).display})"""))
        for mode, expected in [('advanced', 'wf-wrap'), ('proficient', 'scoreScroll'), ('basic', 'mini-staff')]:
            ev(ws, """document.querySelector('.mode[data-mode="%s"]').click()""" % mode, wait=0.4)
            res = ev(ws, """(function(){
              document.getElementById('fsBtn').click();
              var s=document.getElementById('fsScoreWrap'), k=document.querySelector('#fsKbWrap .keyboard');
              return JSON.stringify({shown:document.getElementById('fsOverlay').style.display,
                score:s.firstChild ? (s.firstChild.id || s.firstChild.className) : '',
                keys:k?k.querySelectorAll('.key').length:0,
                scoreH:Math.round(s.getBoundingClientRect().height),
                kbH:Math.round(k.getBoundingClientRect().height)});
            })()""", wait=0.5)
            print("  %s 全屏: %s" % (mode, res))
            if mode == 'advanced':
                shot(ws, "piano-v3-02-fullscreen-advanced.png", viewport_only=True)
            elif mode == 'proficient':
                shot(ws, "piano-v3-03-fullscreen-proficient.png", viewport_only=True)
            ev(ws, """document.getElementById('exitFs').click()""", wait=0.3)
        print("=== DONE ===")
    finally:
        if ws:
            ws.close()
        try:
            proc.terminate()
            proc.wait(timeout=8)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    main()
