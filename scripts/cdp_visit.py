#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
零依赖 CDP 客户端：驱动本机 Chrome 访问真实页面，采集 document.referrer / UA，
用于验证 docs/track.js 的渠道与设备类型判定是否按预期工作。

用法:
  python scripts/cdp_visit.py --url https://h-icar.cn/ --port 9351
  python scripts/cdp_visit.py --url https://h-icar.cn/ --port 9351 \
      --navigate-js "location.href='/tangshi/index.html'" --wait 6
  python scripts/cdp_visit.py --url https://h-icar.cn/ --port 9351 \
      --ua "Mozilla/5.0 (iPhone...) MicroMessenger/8.0.42"
"""
import argparse
import base64
import json
import os
import random
import socket
import struct
import subprocess
import sys
import time
import urllib.request

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


# ---------------------------------------------------------------- WS 客户端
class WS:
    def __init__(self, url):
        assert url.startswith("ws://"), url
        rest = url[5:]
        hostport, _, path = rest.partition("/")
        path = "/" + path
        host, _, port = hostport.partition(":")
        self.sock = socket.create_connection((host, int(port or 80)), timeout=30)
        self.sock.settimeout(30)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            "GET %s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\n"
            "Connection: Upgrade\r\nSec-WebSocket-Key: %s\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n" % (path, hostport, key)
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RuntimeError("ws 握手失败")
            buf += chunk
        if b"101" not in buf.split(b"\r\n")[0]:
            raise RuntimeError("ws 握手未成功: %r" % buf.split(b"\r\n")[0])
        self.buf = buf.split(b"\r\n\r\n", 1)[1]
        self.msg_id = 0

    def _read(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise RuntimeError("ws 连接中断")
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send(self, obj):
        payload = json.dumps(obj).encode("utf-8")
        header = bytearray([0x81])
        n = len(payload)
        if n < 126:
            header.append(0x80 | n)
        elif n < 1 << 16:
            header.append(0x80 | 126)
            header += struct.pack(">H", n)
        else:
            header.append(0x80 | 127)
            header += struct.pack(">Q", n)
        mask = os.urandom(4)
        header += mask
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(bytes(header) + masked)

    def recv(self):
        while True:
            b0, b1 = self._read(2)
            opcode = b0 & 0x0F
            length = b1 & 0x7F
            if length == 126:
                length = struct.unpack(">H", self._read(2))[0]
            elif length == 127:
                length = struct.unpack(">Q", self._read(8))[0]
            data = self._read(length) if length else b""
            if opcode == 0x9:  # ping -> pong
                self.sock.sendall(b"\x8a\x80" + os.urandom(4))
                continue
            if opcode == 0x8:
                raise RuntimeError("ws 被对端关闭")
            return data.decode("utf-8", "replace")

    def call(self, method, params=None, timeout=30):
        self.msg_id += 1
        mid = self.msg_id
        self.send({"id": mid, "method": method, "params": params or {}})
        deadline = time.time() + timeout
        while time.time() < deadline:
            msg = json.loads(self.recv())
            if msg.get("id") == mid:
                if "error" in msg:
                    raise RuntimeError("%s -> %s" % (method, msg["error"]))
                return msg.get("result", {})
        raise TimeoutError(method)

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass

    def drain(self, seconds, sink):
        """非阻塞收集 CDP 事件（Network/Log/Runtime）。"""
        import socket as _socket
        deadline = time.time() + seconds
        self.sock.settimeout(0.8)
        while time.time() < deadline:
            try:
                raw = self.recv()
            except (_socket.timeout, TimeoutError):
                continue
            except Exception:
                break
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            sink.append(msg)
        self.sock.settimeout(30)
        return sink


# ---------------------------------------------------------------- 工具
def http_json(url, timeout=10):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def launch_chrome(port, profile, ua=None):
    args = [
        CHROME, "--headless=new", "--disable-gpu", "--no-sandbox",
        "--no-first-run", "--no-default-browser-check",
        "--disable-extensions", "--disable-background-networking",
        "--remote-debugging-port=%d" % port, "--user-data-dir=%s" % profile,
        "--window-size=1440,900", "about:blank",
    ]
    if ua:
        args.insert(2, "--user-agent=%s" % ua)
    return subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--port", type=int, default=9351)
    ap.add_argument("--ua", default=None)
    ap.add_argument("--navigate-js", default=None,
                    help="首屏加载后执行的 JS（用于制造站内跳转）")
    ap.add_argument("--wait", type=float, default=5.0)
    ap.add_argument("--profile", default=None)
    ap.add_argument("--net-log", action="store_true",
                    help="打印 Network / Log / Runtime 事件摘要")
    ap.add_argument("--net-all", action="store_true",
                    help="打印全部网络请求")
    ap.add_argument("--script-file", default=None,
                    help="页面加载后在页面上下文执行的 JS 文件（async IIFE）")
    ap.add_argument("--screenshot", default=None,
                    help="保存页面截图到指定路径")
    ap.add_argument("--diag", action="store_true",
                    help="采集 SW / Cache / fetch 诊断信息")
    args = ap.parse_args()

    profile = args.profile or os.path.join(os.environ.get("TEMP", "/tmp"),
                                           "cdp_profile_%d" % args.port)
    proc = launch_chrome(args.port, profile, args.ua)
    ws = None
    try:
        # 等待调试端口就绪
        version = None
        for _ in range(60):
            try:
                version = http_json("http://127.0.0.1:%d/json/version" % args.port)
                break
            except Exception:
                time.sleep(0.5)
        if not version:
            raise RuntimeError("Chrome 调试端口未就绪")

        targets = http_json("http://127.0.0.1:%d/json/list" % args.port)
        page = next(t for t in targets if t.get("type") == "page")
        ws = WS(page["webSocketDebuggerUrl"])

        ws.call("Page.enable")
        ws.call("Runtime.enable")
        ws.call("Network.enable")
        ws.call("Log.enable")
        ws.call("Network.setCacheDisabled", {"cacheDisabled": True})
        events = []
        ws.call("Page.navigate", {"url": args.url})
        ws.drain(args.wait, events)

        if args.navigate_js:
            ws.call("Runtime.evaluate",
                    {"expression": args.navigate_js, "awaitPromise": False})
            ws.drain(args.wait, events)

        res = ws.call("Runtime.evaluate", {
            "expression": "JSON.stringify({url:location.href,ref:document.referrer,"
                          "ua:navigator.userAgent,title:document.title,"
                          "queue:(function(){try{return localStorage.getItem('site_visit_queue')||''}catch(e){return 'ERR'}})(),"
                          "dev:(function(){try{return localStorage.getItem('site_visit_device')||''}catch(e){return 'ERR'}})(),"
                          "minimal:(function(){try{return localStorage.getItem('site_visit_minimal_until')||''}catch(e){return 'ERR'}})()})",
            "returnByValue": True})
        info = json.loads(res["result"]["value"])
        print(json.dumps(info, ensure_ascii=False))

        if args.script_file:
            js = open(args.script_file, encoding="utf-8").read()
            r = ws.call("Runtime.evaluate", {
                "expression": js, "awaitPromise": True, "returnByValue": True})
            val = r.get("result", {}).get("value")
            if r.get("exceptionDetails"):
                print("[SCRIPT-ERR] " + str(r["exceptionDetails"])[:400], file=sys.stderr)
            print("[SCRIPT] " + str(val)[:4000])

        if args.screenshot:
            shot = ws.call("Page.captureScreenshot", {"format": "png",
                                                      "captureBeyondViewport": True})
            import base64 as _b64
            with open(args.screenshot, "wb") as f:
                f.write(_b64.b64decode(shot["data"]))
            print("[SHOT] " + args.screenshot, file=sys.stderr)

        if args.net_log or args.net_all:
            print("---- 网络 / 控制台事件 ----", file=sys.stderr)
            for e in events:
                m = e.get("method", "")
                p = e.get("params", {})
                hit = (any(k in p.get("request", {}).get("url", "")
                           for k in ("track.js", "page_visits", "rest/v1"))
                       or any(k in p.get("response", {}).get("url", "")
                              for k in ("track.js", "page_visits", "rest/v1")))
                if m == "Network.requestWillBeSent":
                    if args.net_all or hit:
                        print("[REQ ] %s %s" % (p.get("request", {}).get("method"),
                                               p.get("request", {}).get("url")))
                elif m == "Network.responseReceived":
                    if args.net_all or hit:
                        r = p.get("response", {})
                        print("[RESP] %s %s sw=%s" % (r.get("status"), r.get("url"),
                                                      r.get("fromServiceWorker")))
                elif m == "Network.loadingFailed":
                    print("[FAIL] %s %s" % (p.get("type"), p.get("errorText")))
                elif m == "Log.entryAdded":
                    e2 = p.get("entry", {})
                    print("[LOG ] %s %s" % (e2.get("level"), str(e2.get("text"))[:200]))
                elif m == "Runtime.exceptionThrown":
                    det = p.get("exceptionDetails", {})
                    print("[ERR ] %s" % str(det.get("text"))[:200])
                elif m == "Runtime.consoleAPICalled":
                    txt = " ".join(str(a.get("value", a.get("description", "")))
                                   for a in p.get("args", []))
                    print("[CONS] %s %s" % (p.get("type"), txt[:200]))

        if args.diag:
            diag_js = (
                "(async()=>{const out={};"
                "out.controller=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);"
                "try{const rs=await navigator.serviceWorker.getRegistrations();"
                "out.regs=rs.map(r=>r.scope+':'+(r.active?r.active.state:'none'));}catch(e){out.regs='ERR';}"
                "try{out.caches=await caches.keys();}catch(e){out.caches='ERR';}"
                "try{const r=await fetch('/track.js?probe='+Date.now(),{cache:'no-store'});"
                "const t=await r.text();out.fetchTrack={status:r.status,len:t.length,"
                "hasChannel:t.indexOf('device_type')>=0};}catch(e){out.fetchTrack='ERR '+e.message;}"
                "try{out.res=performance.getEntriesByType('resource').map(e=>e.name)"
                ".filter(n=>n.indexOf('page_visits')>=0);}catch(e){out.res='ERR';}"
                "return JSON.stringify(out);})()")
            d = ws.call("Runtime.evaluate",
                        {"expression": diag_js, "awaitPromise": True,
                         "returnByValue": True})
            print("[DIAG] " + str(d.get("result", {}).get("value"))[:600],
                  file=sys.stderr)
    finally:
        if ws:
            ws.close()
        try:
            proc.terminate()
            proc.wait(timeout=10)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass


if __name__ == "__main__":
    main()
