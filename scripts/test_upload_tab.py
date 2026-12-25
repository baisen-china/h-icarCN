#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""真实点击主站「上传」标签，验证 hash 路由与访问统计"""
import importlib.util
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9398
BASE = "http://127.0.0.1:8901"


def ev(ws, expr, wait=0.4):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:400])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_upload_%d" % int(time.time())))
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
        ws.call("Page.addScriptToEvaluateOnNewDocument", {
            "source": """
            window.__tracked = [];
            var _f = window.fetch;
            window.fetch = function (u, o) {
              try {
                var url = String(u && u.url ? u.url : u);
                var body = o && o.body ? String(o.body) : '';
                if (url.indexOf('page_visits') >= 0 || body.indexOf('page_visits') >= 0) window.__tracked.push(body || url);
              } catch (e) {}
              return _f.apply(this, arguments);
            };
            """
        })
        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(4.0)

        info = ev(ws, """(function(){
          var tabs = Array.prototype.map.call(document.querySelectorAll('*'), function(e){
            return e.tagName==='UNI-TABBAR'||e.className&&String(e.className).indexOf('tabbar')>=0 ? 1:0;});
          var links = Array.prototype.slice.call(document.querySelectorAll('a,div,span,li'))
            .filter(function(e){ return e.children.length===0 && e.textContent.trim()==='上传'; })
            .map(function(e){ return {tag:e.tagName, cls:String(e.className), txt:e.textContent.trim()}; });
          return {hash: location.hash, path: location.pathname, uploadEls: links};
        })()""")
        print("初始:", json.dumps(info, ensure_ascii=False)[:600] if False else info)

        print("\n点击「上传」标签…")
        ev(ws, """(function(){
          var el = Array.prototype.slice.call(document.querySelectorAll('*'))
            .filter(function(e){ return e.children.length===0 && e.textContent.trim()==='上传'; })[0];
          if(!el) return 'not found';
          el.click();
          return 'clicked ' + el.tagName + ' ' + el.className;
        })()""", wait=2.5)
        after = ev(ws, """(function(){
          var q=JSON.parse(localStorage.getItem('site_visit_queue')||'[]');
          var pages=[];
          (window.__tracked||[]).forEach(function(){ pages.push('x'); });
          var el=document.querySelector('uni-page[data-page]');
          return {hash: location.hash, path: location.pathname,
                  domPage: el? el.getAttribute('data-page'):'',
                  queued: q.map(function(r){return r.page;}),
                  trackedCount: pages.length};
        })()""")
        print("点击后:", after)

        # 队列可能已上报成功，改看拦截记录
        up = ev(ws, """(function(){
          var pages=[];
          (window.__tracked||[]).forEach(function(b){
            try{ (JSON.parse(b)||[]).forEach(function(r){ pages.push(r.page); }); }catch(e){ pages.push('?'); }
          });
          return pages;
        })()""")
        print("上报的 page 序列:", up)
        print("含 upload:", 'upload' in up)
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    import json
    main()
