#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
复刻 admin-api Edge Function 中 `stats` 动作的聚合逻辑，
用 Management API 读取真实 page_visits 数据，产出与线上接口同构的统计 JSON。
用于在无法获取后台口令时验证「后台统计页」对新维度的渲染。

用法: python scripts/build_stats_payload.py --days 30
输出: 输出目录下的 stats_payload.json
"""
import argparse
import json
import os
import time
import urllib.request

PROJECT_REF = "etxxigwpnhjjbebybdoz"
TOKEN_FILE = os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")),
                          "Temp", "sb_token.txt")

CHANNEL_CN = {
    "direct": "直接访问", "search": "搜索引擎", "social": "社交分享",
    "wechat": "微信内置浏览器", "internal": "站内跳转", "other": "其他外链",
    "unknown": "未采集",
}
DEVICE_CN = {"mobile": "手机", "tablet": "平板", "desktop": "电脑", "unknown": "未采集"}


def load_token():
    raw = open(TOKEN_FILE, "rb").read().decode("utf-8").strip()
    if raw.startswith("\ufeff"):
        raw = raw[1:]
    return raw


def run_sql(query):
    token = load_token()
    req = urllib.request.Request(
        "https://api.supabase.com/v1/projects/%s/database/query" % PROJECT_REF,
        data=json.dumps({"query": query}).encode("utf-8"),
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
        method="POST")
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--out", default=os.path.join(os.environ.get("LOCALAPPDATA", "."), "Temp", "stats_payload.json"))
    args = ap.parse_args()

    CN = 8 * 3600000
    cn_now = time.time() * 1000 + CN
    today = time.strftime("%Y-%m-%d", time.gmtime(cn_now / 1000))
    max_date = time.strftime("%Y-%m-%d", time.gmtime((cn_now + 86400000) / 1000))
    since = time.strftime("%Y-%m-%d", time.gmtime((time.time() * 1000 - args.days * 86400000 + CN) / 1000))

    rows = run_sql(
        "select page, device_id, visit_date, channel, ref_host, device_type, "
        "to_char(created_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS') as created_utc "
        "from public.page_visits where visit_date >= '%s' order by visit_date asc limit 50000" % since)

    device_first, device_date_pages = {}, {}
    for r in rows:
        date = (r.get("visit_date") or (r.get("created_utc") or "")[:10] or "")[:10]
        page = str(r.get("page") or "home")[:64]
        dev = str(r.get("device_id") or "anon")
        if not date:
            continue
        if dev not in device_first or date < device_first[dev]:
            device_first[dev] = date
        device_date_pages.setdefault(dev + "|" + date, set()).add(page)

    by_date, by_page, by_channel, by_device, by_host = {}, {}, {}, {}, {}
    hours = [0] * 24
    all_devices = set()

    for r in rows:
        date = (r.get("visit_date") or (r.get("created_utc") or "")[:10] or "")[:10]
        page = str(r.get("page") or "home")[:64]
        dev = str(r.get("device_id") or "anon")
        if not date or date > max_date:
            continue
        by_date.setdefault(date, {"pv": 0, "uv": set(), "new": set(), "ret": set()})
        by_page.setdefault(page, {"pv": 0, "uv": set()})
        by_date[date]["pv"] += 1
        by_page[page]["pv"] += 1
        by_date[date]["uv"].add(dev)
        by_page[page]["uv"].add(dev)
        all_devices.add(dev)
        if device_first.get(dev) == date:
            by_date[date]["new"].add(dev)
        else:
            by_date[date]["ret"].add(dev)

        chan = str(r.get("channel") or "")[:32] or "unknown"
        by_channel.setdefault(chan, {"pv": 0, "uv": set()})
        by_channel[chan]["pv"] += 1
        by_channel[chan]["uv"].add(dev)

        dtype = str(r.get("device_type") or "")[:16] or "unknown"
        by_device.setdefault(dtype, {"pv": 0, "uv": set()})
        by_device[dtype]["pv"] += 1
        by_device[dtype]["uv"].add(dev)

        host = r.get("ref_host")
        if host:
            by_host[host] = by_host.get(host, 0) + 1

        hh = str(r.get("created_utc") or "")[11:13]
        if hh.isdigit():
            hours[(int(hh) + 8) % 24] += 1

    daily = [{"date": d, "pv": by_date[d]["pv"], "uv": len(by_date[d]["uv"]),
              "newUv": len(by_date[d]["new"]), "returningUv": len(by_date[d]["ret"])}
             for d in sorted(by_date)]
    pages = sorted(({"page": p, "pv": v["pv"], "uv": len(v["uv"])} for p, v in by_page.items()),
                   key=lambda x: -x["pv"])
    channels = sorted(({"channel": c, "label": CHANNEL_CN.get(c, c), "pv": v["pv"], "uv": len(v["uv"])}
                       for c, v in by_channel.items()), key=lambda x: -x["pv"])
    devices = sorted(({"type": d, "label": DEVICE_CN.get(d, d), "pv": v["pv"], "uv": len(v["uv"])}
                      for d, v in by_device.items()), key=lambda x: -x["pv"])
    hosts = sorted(({"host": h, "pv": v} for h, v in by_host.items()),
                   key=lambda x: -x["pv"])[:10]

    depth_sum = sum(len(s) for s in device_date_pages.values())
    depth_count = len(device_date_pages)

    payload = {
        "days": args.days, "since": since,
        "totalPv": sum(p["pv"] for p in pages), "totalUv": len(all_devices),
        "daily": daily, "pages": pages, "channels": channels, "devices": devices,
        "hours": [{"hour": h, "pv": v} for h, v in enumerate(hours)],
        "hosts": hosts,
        "avgDepth": round(depth_sum / depth_count, 2) if depth_count else 0,
        "extraFields": True, "truncated": len(rows) >= 50000,
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(json.dumps({k: payload[k] for k in
                      ("totalPv", "totalUv", "avgDepth", "extraFields", "since")},
                     ensure_ascii=False))
    print("channels=", json.dumps(channels, ensure_ascii=False))
    print("devices=", json.dumps(devices, ensure_ascii=False))
    print("hosts=", json.dumps(hosts, ensure_ascii=False))
    print("rows=", len(rows), "-> ", args.out)


if __name__ == "__main__":
    main()
