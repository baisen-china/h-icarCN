#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""探查 uni-app SPA 切换页面后的可观测状态（用于上传页访问统计）"""
import importlib.util
import json
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("cdp_visit", os.path.join(HERE, "cdp_visit.py"))
cdp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cdp)

PORT = 9399
BASE = "http://127.0.0.1:8901"


def ev(ws, expr, wait=0.4):
    r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": True, "returnByValue": True})
    if r.get("exceptionDetails"):
        print("  [JS ERR]", str(r["exceptionDetails"])[:300])
    time.sleep(wait)
    return r.get("result", {}).get("value")


def main():
    proc = cdp.launch_chrome(PORT, os.path.join(os.environ.get("TEMP", "/tmp"), "cdp_probe_%d" % int(time.time())))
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
        ws.call("Page.navigate", {"url": BASE + "/"})
        time.sleep(4.0)

        print("\n[A] 全局可用性")
        print(ev(ws, """(function(){
          return {
            getCurrentPages: typeof getCurrentPages,
            uni: typeof window.uni,
            __uniRoutes: typeof window.__uniRoutes,
            vueApp: !!document.querySelector('#app').__vue_app__,
            bodyCls: document.body.className,
            appHtml: document.querySelector('#app').innerHTML.slice(0,300)
          };
        })()"""))

        print("\n[B] 切换到上传页后 DOM 特征")
        ev(ws, """(function(){
          var el = Array.prototype.slice.call(document.querySelectorAll('*'))
            .filter(function(e){ return e.children.length===0 && e.textContent.trim()==='上传'; })[0];
          if(el) el.click();
          return 'clicked';
        })()""", wait=2.5)

        print(ev(ws, """(function(){
          var pages = [];
          try { pages = (getCurrentPages()||[]).map(function(p){ return (p.route||p.$page&&p.$page.route||p.__route__||'?')+'' }); } catch(e){ pages=['ERR '+e.message]; }
          var uniPages = Array.prototype.map.call(document.querySelectorAll('uni-page,uni-page-wrapper,uni-page-body'),
            function(e){ return {tag:e.tagName, cls:String(e.className).slice(0,60),
                                  attrs:Array.prototype.map.call(e.attributes,function(a){return a.name+'='+a.value;}).join(' ').slice(0,120),
                                  txt:(e.innerText||'').replace(/\\s+/g,' ').slice(0,80)}; });
          var heads = Array.prototype.map.call(document.querySelectorAll('uni-page-head-title, .uni-page-head__title'),
            function(e){ return e.textContent.trim(); });
          return {hash:location.hash, pages:pages, uniPages:uniPages, heads:heads,
                  bodyTxt:(document.body.innerText||'').replace(/\\s+/g,' ').slice(0,300)};
        })()"""))

        print("\n[C] 切回排名后 DOM 特征")
        ev(ws, """(function(){
          var el = Array.prototype.slice.call(document.querySelectorAll('*'))
            .filter(function(e){ return e.children.length===0 && e.textContent.trim()==='排名'; })[0];
          if(el) el.click();
          return 'clicked';
        })()""", wait=2.0)
        print(ev(ws, """(function(){
          var pages=[];
          try { pages=(getCurrentPages()||[]).map(function(p){return p.route||'?';}); } catch(e){ pages=['ERR']; }
          return {hash:location.hash, pages:pages,
                  bodyTxt:(document.body.innerText||'').replace(/\\s+/g,' ').slice(0,200)};
        })()"""))
    finally:
        try:
            proc.terminate()
        except Exception:
            pass


if __name__ == "__main__":
    main()
