#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""钢琴学习模块 v2 交互与响应式测试（CDP 真实浏览器）"""
import base64
import importlib.util
import json
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9380
URL = "http://127.0.0.1:8901/piano/"
OUT = os.path.join(os.path.dirname(HERE), "验证截图")
os.makedirs(OUT, exist_ok=True)


def ev(ws, expr, wait=0.25):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True,
                                     "returnByValue": True})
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


def metrics(ws, w, h, mobile=False):
    ws.call("Emulation.setDeviceMetricsOverride", {
        "width": w, "height": h, "deviceScaleFactor": 1, "mobile": mobile
    })


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_piano_v2"))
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

        print("=== 1. 桌面初始化 ===")
        print(ev(ws, """JSON.stringify({
          songs: PianoSongs.songs.length,
          songNames: PianoSongs.songs.map(s=>s.name),
          timbres: PianoAudio.timbres,
          full88Visible: getComputedStyle(document.querySelector('#rangeSeg button[data-range="full"]')).display !== 'none',
          full88On: document.querySelector('#rangeSeg button[data-range="full"]').classList.contains('on'),
          fsBtnHidden: getComputedStyle(document.getElementById('fsBtn')).display === 'none',
          keys: document.querySelectorAll('#kbBasic .key').length,
          whites: document.querySelectorAll('#kbBasic .key.white').length,
          noScroll: !document.querySelector('#kbBasic').closest('.kb-shell').classList.contains('scrollable'),
          kbW: document.getElementById('kbBasic').getBoundingClientRect().width,
          wrapW: document.getElementById('kbBasic').parentElement.clientWidth,
          range: document.getElementById('kbRangeInfo').textContent,
          miniStaff: !!document.getElementById('miniScore'),
          audio: PianoAudio.supported
        })"""))

        print("=== 2. 初级：按 C4 → 迷你五线谱 + 历史 ===")
        print(ev(ws, """(function(){
          var k = document.querySelector('#kbBasic .key[data-midi="60"]');
          k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));
          var r = { pressed:k.classList.contains('pressed'), note:document.getElementById('basicNote').textContent,
            hist:document.querySelectorAll('#hist span:not(.ph)').length,
            mini:document.getElementById('miniScore').innerHTML.indexOf('<ellipse') >= 0,
            meta:document.getElementById('basicMeta').textContent.slice(0,70) };
          k.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
          return JSON.stringify(r);
        })()"""))
        shot(ws, "piano-v2-01-basic-desktop.png")

        print("=== 3. 桌面端范围切换：88 键 ↔ 三个八度 ===")
        print(ev(ws, """(function(){
          document.querySelector('#rangeSeg button[data-range="three"]').click();
          var three = { keys: document.querySelectorAll('#kbBasic .key').length,
            range: document.getElementById('kbRangeInfo').textContent };
          document.querySelector('#rangeSeg button[data-range="full"]').click();
          var wrap = document.getElementById('kbBasic').parentElement;
          return JSON.stringify({ three: three,
            fullKeys: document.querySelectorAll('#kbBasic .key').length,
            fullWhites: document.querySelectorAll('#kbBasic .key.white').length,
            noScroll: !document.getElementById('kbBasic').closest('.kb-shell').classList.contains('scrollable'),
            kbW: document.getElementById('kbBasic').getBoundingClientRect().width,
            wrapW: wrap.clientWidth,
            advKeys: document.querySelectorAll('#kbAdv .key').length,
            proKeys: document.querySelectorAll('#kbPro .key').length,
            range: document.getElementById('kbRangeInfo').textContent });
        })()"""))

        print("=== 4. 标注切换 & 设置抽屉 ===")
        print(ev(ws, """(function(){
          document.querySelector('#labelSeg button[data-label="jianpu"]').click();
          var jp = document.querySelector('#kbBasic .key[data-midi="60"] .nm').textContent;
          document.querySelector('#labelSeg button[data-label="both"]').click();
          document.getElementById('gearBtn').click();
          document.querySelector('#timbreSeg button[data-timbre="rhodes"]').click();
          document.getElementById('volume').value = 65; document.getElementById('volume').dispatchEvent(new Event('input'));
          document.getElementById('reverb').value = 40; document.getElementById('reverb').dispatchEvent(new Event('input'));
          document.getElementById('judgeWin').value = 400; document.getElementById('judgeWin').dispatchEvent(new Event('input'));
          var r = { jianpu:jp, timbre:PianoAudio.getTimbre(), volume:PianoAudio.getVolume(),
            reverb:PianoAudio.getReverb(), saved: !!localStorage.getItem('piano_studio_v2') };
          document.getElementById('drawerClose').click();
          return JSON.stringify(r);
        })()"""))

        print("=== 5. 进阶：瀑布流 + 按对 √ / 按错 × ===")
        ev(ws, """(function(){
          document.querySelector('.mode[data-mode="advanced"]').click();
          document.querySelector('#songSeg .chip[data-i="0"]').click(); // C 大调音阶，首音 C4
          document.getElementById('advTempo').value = 120;
          document.getElementById('advTempo').dispatchEvent(new Event('input'));
          document.getElementById('advStart').click();
          return 'started';
        })()""", wait=1.9)
        print("  判定线状态:", ev(ws, """JSON.stringify({badge:document.getElementById('advBadge').textContent,
          status:document.getElementById('advStatus').textContent,
          wfW:document.getElementById('waterfall').width, wfH:document.getElementById('waterfall').height})""", wait=0.1))
        # 按对 C4(60)
        print("  按对:", ev(ws, """(function(){
          var k=document.querySelector('#kbAdv .key[data-midi="60"]');
          k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:11}));
          k.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:11}));
          return JSON.stringify({status:document.getElementById('advStatus').textContent,
            hit:document.getElementById('advHit').textContent, bad:document.getElementById('advBad').textContent,
            mark:k.querySelector('.mark').textContent});
        })()""", wait=0.1))
        time.sleep(0.5)
        # 下一音 D4(62)，故意按错 F4(65)
        print("  按错:", ev(ws, """(function(){
          var wrong=document.querySelector('#kbAdv .key[data-midi="65"]');
          wrong.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:12}));
          wrong.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:12}));
          var right=document.querySelector('#kbAdv .key[data-midi="62"]');
          return JSON.stringify({status:document.getElementById('advStatus').textContent,
            hit:document.getElementById('advHit').textContent, bad:document.getElementById('advBad').textContent,
            wrongMark:wrong.querySelector('.mark').textContent,
            rightAutoHint:right.classList.contains('hint-auto')||right.classList.contains('pressed')});
        })()""", wait=0.2))
        shot(ws, "piano-v2-02-advanced.png")

        print("=== 6. 完整自动跟弹 → 结算报告 + 曲线 ===")
        ev(ws, """(function(){
          document.getElementById('advRetry').click();
          document.getElementById('advStart').click();
          var song = PianoSongs.songs[0], ms = 60000/(song.bpm*1.2);
          song.rhNotes.forEach(function(n){
            setTimeout(function(){
              var k=document.querySelector('#kbAdv .key[data-midi="'+n.midi+'"]');
              if(k){ k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:99}));
                     k.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:99})); }
            }, 1800 + n.beat*ms);
          });
          return 'auto-playing';
        })()""")
        time.sleep(14)
        print(ev(ws, """JSON.stringify({
          reportShown: document.getElementById('report').classList.contains('show'),
          chartShown: document.getElementById('chartCard').classList.contains('show'),
          acc: document.getElementById('rpAcc').textContent,
          ovl: document.getElementById('rpOvl').textContent,
          grade: document.getElementById('rpGrade').textContent,
          match: document.getElementById('matchRate').textContent,
          rpChartW: document.getElementById('rpChart').width
        })"""))
        shot(ws, "piano-v2-03-report.png")
        ev(ws, """document.getElementById('rpDone').click()""")

        print("=== 7. 熟练：五线谱 + 提示开关 ===")
        ev(ws, """(function(){
          document.querySelector('.mode[data-mode="proficient"]').click();
          document.querySelector('#songSeg2 .chip[data-i="2"]').click(); // 小星星
          document.getElementById('proLh').checked = true; document.getElementById('proLh').dispatchEvent(new Event('change'));
          document.getElementById('proStart').click();
          return 'started';
        })()""", wait=2.3)
        print(ev(ws, """JSON.stringify({
          staffW: document.getElementById('scoreCanvas').width,
          staffH: document.getElementById('scoreCanvas').height,
          hintOn: document.getElementById('proHint').checked,
          lhOn: document.getElementById('proLh').checked,
          status: document.getElementById('proStatus').textContent
        })"""))
        shot(ws, "piano-v2-04-proficient-staff.png")
        ev(ws, """document.getElementById('proHint').click(); document.getElementById('proHint').dispatchEvent(new Event('change'))""")

        print("=== 8. 平板 834x1112：88 键可见 ===")
        ws.call("Emulation.setUserAgentOverride", {"userAgent": "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"})
        metrics(ws, 834, 1112)
        time.sleep(0.5)
        print(ev(ws, """JSON.stringify({
          full88: getComputedStyle(document.querySelector('#rangeSeg button[data-range="full"]')).display !== 'none',
          range: document.getElementById('kbRangeInfo').textContent
        })"""))
        shot(ws, "piano-v2-05-tablet.png")

        print("=== 9. 手机 390x844：88 键隐藏 + 全屏入口隐藏 ===")
        ws.call("Emulation.setUserAgentOverride", {"userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"})
        metrics(ws, 390, 844, mobile=True)
        ev(ws, """document.querySelector('.mode[data-mode="basic"]').click()""", wait=0.5)
        print(ev(ws, """JSON.stringify({
          full88: getComputedStyle(document.querySelector('#rangeSeg button[data-range="full"]')).display !== 'none',
          fsBtn: getComputedStyle(document.getElementById('fsBtn')).display !== 'none',
          range: document.getElementById('kbRangeInfo').textContent
        })"""))
        shot(ws, "piano-v2-06-mobile-portrait.png")

        print("=== 10. 手机横屏 844x390：全屏只显示乐谱与键盘 ===")
        metrics(ws, 844, 390, mobile=True)
        time.sleep(0.6)
        print(ev(ws, """JSON.stringify({
          full88: getComputedStyle(document.querySelector('#rangeSeg button[data-range="full"]')).display !== 'none',
          fsBtn: getComputedStyle(document.getElementById('fsBtn')).display !== 'none'
        })"""))
        print("  全屏:", ev(ws, """(function(){ document.getElementById('fsBtn').click();
          var k=document.querySelector('#fsKbWrap .keyboard'), s=document.getElementById('fsScoreWrap');
          return JSON.stringify({shown:document.getElementById('fsOverlay').style.display,
            scoreChild:s.firstChild? s.firstChild.id || s.firstChild.className : '',
            keys:k?k.querySelectorAll('.key').length:0,
            kbH:k?Math.round(k.getBoundingClientRect().height):0,
            scoreH:Math.round(s.getBoundingClientRect().height),
            toolbarVisible:getComputedStyle(document.querySelector('.toolbar')).display !== 'none'});
        })()""", wait=0.6))
        shot(ws, "piano-v2-07-mobile-fullscreen.png")
        print("  退出:", ev(ws, """(function(){ document.getElementById('exitFs').click();
          return JSON.stringify({shown:document.getElementById('fsOverlay').style.display,
            scoreBack:!!document.getElementById('miniStaff'),
            kbBack:!!document.querySelector('#panel-basic .kb-wrap')});
        })()""", wait=0.3))
        shot(ws, "piano-v2-08-mobile-landscape.png")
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
