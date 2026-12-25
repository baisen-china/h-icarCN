#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴模块 · 延音踏板专项验证

规则：
  1. 默认档位按模式固定：初级关 / 进阶开 / 熟练开
  2. 换曲、开始 / 停止 / 重来、失焦都不得改变档位
  3. 只有用户主动切换延音开关才记到当前模式（按模式各自记忆）
  4. 空格键为临时延音，松手恢复
  5. 界面显示与音频引擎状态必须始终一致
"""
import base64
import importlib.util
import json
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9411
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8901"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)

ok = fail = 0


def check(label, cond, extra=""):
    global ok, fail
    if cond:
        ok += 1
        print("  \u2713 %s %s" % (label, extra))
    else:
        fail += 1
        print("  \u2717 %s %s" % (label, extra))


def ev(ws, expr, wait=0.35):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:400])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def pedal(ws):
    """读取当前延音状态：界面显示 + 音频引擎状态"""
    return ev(ws, """(function(){
      var b = document.getElementById('pedalBtn');
      var on = b.classList.contains('on');
      return {
        ui: on,
        text: b.textContent.trim(),
        engine: window.PianoAudio.isPedal(),
        mode: (function(){ var m=document.querySelector('.mode.on'); return m? m.dataset.mode:''; })()
      };
    })()""")


def mode(ws, m):
    ev(ws, "document.querySelector('.mode[data-mode=%s]').click()" % m, wait=0.8)


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_pedal_%d" % int(time.time())))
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
        ws.call("Emulation.setDeviceMetricsOverride",
                {"width": 1440, "height": 900, "deviceScaleFactor": 1, "mobile": False})

        # 清空存储，从干净状态开始
        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(1.5)
        ev(ws, "try{localStorage.clear();}catch(e){}")
        ws.call("Page.navigate", {"url": BASE + "/piano/"})
        time.sleep(2.5)

        print("\n[1] 默认档位：初级关 / 进阶开 / 熟练开")
        p = pedal(ws)
        check("初始（初级）延音关", p["ui"] is False and p["engine"] is False, str(p))
        check("界面与引擎一致", p["ui"] == p["engine"], str(p))

        mode(ws, "advanced")
        p = pedal(ws)
        check("进阶延音开", p["ui"] is True and p["engine"] is True, str(p))

        mode(ws, "proficient")
        p = pedal(ws)
        check("熟练延音开", p["ui"] is True and p["engine"] is True, str(p))

        mode(ws, "basic")
        p = pedal(ws)
        check("回初级延音关", p["ui"] is False and p["engine"] is False, str(p))

        print("\n[2] 开始 / 停止 / 重来 / 换曲 都不得改变档位")
        mode(ws, "advanced")
        ev(ws, "document.getElementById('advStart').click()", wait=1.6)
        p = pedal(ws)
        check("点『开始』后延音仍为开", p["ui"] is True and p["engine"] is True, str(p))

        ev(ws, "document.getElementById('advStop').click()", wait=0.8)
        p = pedal(ws)
        check("点『停止』后延音仍为开", p["ui"] is True and p["engine"] is True, str(p))

        ev(ws, "document.getElementById('advRetry').click()", wait=0.8)
        p = pedal(ws)
        check("点『重来』后延音仍为开", p["ui"] is True and p["engine"] is True, str(p))

        # 换曲
        ev(ws, """(function(){
          var btns = document.querySelectorAll('#songSeg2 .chip[data-i]');
          for (var i=0;i<btns.length;i++) if (btns[i].getAttribute('data-i') !== '0') { btns[i].click(); break; }
        })()""", wait=1.2)
        p = pedal(ws)
        check("换曲后延音仍为开", p["ui"] is True and p["engine"] is True, str(p))

        # 切分类（会触发自动换曲）
        ev(ws, """(function(){
          var b = document.querySelector('#songSeg2 .chip[data-cat]');
          if (b) b.click();
        })()""", wait=1.2)
        p = pedal(ws)
        check("切分类（自动换曲）后延音仍为开", p["ui"] is True and p["engine"] is True, str(p))

        print("\n[3] 窗口失焦不得改变档位")
        ws.call("Runtime.evaluate", {"expression": "window.dispatchEvent(new Event('blur'))"})
        time.sleep(0.6)
        p = pedal(ws)
        check("失焦后延音仍为开", p["ui"] is True and p["engine"] is True, str(p))

        print("\n[4] 用户主动改变 → 按模式各自记忆")
        ev(ws, "document.getElementById('pedalBtn').click()", wait=0.6)
        p = pedal(ws)
        check("进阶手动关闭生效", p["ui"] is False and p["engine"] is False, str(p))

        mode(ws, "proficient")
        p = pedal(ws)
        check("切熟练仍为开（不影响进阶的记忆）", p["ui"] is True and p["engine"] is True, str(p))

        mode(ws, "advanced")
        p = pedal(ws)
        check("切回进阶记住关闭状态", p["ui"] is False and p["engine"] is False, str(p))

        mode(ws, "basic")
        p = pedal(ws)
        check("初级仍为关", p["ui"] is False and p["engine"] is False, str(p))

        print("\n[5] 空格键为临时延音")
        mode(ws, "basic")
        ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keydown', {code:'Space', key:' ', bubbles:true}));
        })()""", wait=0.5)
        p = pedal(ws)
        check("空格按下临时开启", p["ui"] is True and p["engine"] is True, str(p))
        ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keyup', {code:'Space', key:' ', bubbles:true}));
        })()""", wait=0.5)
        p = pedal(ws)
        check("空格松开恢复原档位（初级关）", p["ui"] is False and p["engine"] is False, str(p))

        mode(ws, "proficient")
        ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keydown', {code:'Space', key:' ', bubbles:true}));
        })()""", wait=0.5)
        p = pedal(ws)
        check("熟练空格按下仍为开", p["ui"] is True and p["engine"] is True, str(p))
        ev(ws, """(function(){
          document.dispatchEvent(new KeyboardEvent('keyup', {code:'Space', key:' ', bubbles:true}));
        })()""", wait=0.5)
        p = pedal(ws)
        check("熟练空格松开恢复为开", p["ui"] is True and p["engine"] is True, str(p))

        print("\n[6] 重新加载页面：记忆保留，且默认档位不被污染")
        ws.call("Page.navigate", {"url": BASE + "/piano/"})
        time.sleep(2.5)
        p = pedal(ws)
        check("重载后（熟练）延音开", p["ui"] is True and p["engine"] is True, str(p))
        mode(ws, "advanced")
        p = pedal(ws)
        check("重载后进阶仍记住关闭", p["ui"] is False and p["engine"] is False, str(p))

        print("\n[7] 截图")
        r = ws.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": True})
        pth = os.path.join(OUT, "piano-pedal-进阶-延音关闭.png")
        with open(pth, "wb") as f:
            f.write(base64.b64decode(r["data"]))
        print("  截图:", os.path.basename(pth))

    finally:
        try:
            proc.terminate()
        except Exception:
            pass

    print("\n结果：%d 通过 / %d 失败" % (ok, fail))
    return 1 if fail else 0


if __name__ == "__main__":
    raise SystemExit(main())
