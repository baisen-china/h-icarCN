import urllib.request, time, re
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def get(u):
    try:
        return op.open(urllib.request.Request(u, headers={'Cache-Control': 'no-cache'}),
                       timeout=25).read().decode('utf-8', errors='replace')
    except Exception as e:
        return 'ERR ' + str(e)


for i in range(12):
    t = int(time.time())
    idx = get('https://h-icar.cn/piano/index.html?t=%d' % t)
    app = get('https://h-icar.cn/piano/piano-app.js?t=%d' % t)
    aud = get('https://h-icar.cn/piano/piano-audio.js?t=%d' % t)
    sw = get('https://h-icar.cn/piano/sw.js?t=%d' % t)
    mf = get('https://h-icar.cn/piano/manifest.json?t=%d' % t)
    checks = {
        'manifest 链接': 'rel="manifest"' in idx,
        '暂停按钮': 'advPause' in idx,
        '延迟滑条(HTML)': 'judgeLat' in idx,
        '延迟滑条(JS)': 'judgeLat' in app,
        '游离音': "kind: 'stray'" in app or "kind:'stray'" in app,
        '预备拍': 'countIn' in app,
        '调试钩子': '__piano' in app,
        '复音上限': 'MAX_VOICES' in aud,
        'onPedal': 'onPedal' in aud,
        'sw v5': 'piano-v5' in sw,
        'manifest 内容': '钢琴练习' in mf,
    }
    missing = [k for k, v in checks.items() if not v]
    print('try %d 未就绪项: %s' % (i + 1, missing if missing else '无 ✓'))
    if not missing:
        print('  sw:', re.findall(r"CACHE = '([^']+)'", sw))
        print('  manifest 名称:', re.findall(r'"short_name":\s*"([^"]+)"', mf))
        break
    time.sleep(12)
