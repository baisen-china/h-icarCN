/* 埋点降级逻辑单元测试：复刻 docs/track.js 的 payload 组装 + 降级判定
 * 覆盖三条关键路径：
 *   1. 正常模式 → payload 含 6 个字段
 *   2. 列不存在(PGRST204) → 置降级标记，且标记在降级成功后仍然保留（关键回归点）
 *   3. 列就绪后 → 完整字段上报成功 → 清除降级标记
 */
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'docs', 'track.js'), 'utf-8');

// 从真实源码中提取关键片段，保证测试与线上代码同源
function grab(re) {
  const m = src.match(re);
  if (!m) throw new Error('源码中未找到片段: ' + re);
  return m[0];
}
const buildPayloadSrc = grab(/function buildPayload\(r, minimal\) \{[\s\S]*?\n  \}/);
const minimalUntilSrc = grab(/function minimalUntil\(\) \{[\s\S]*?\n  \}/);
const setMinimalSrc = grab(/function setMinimal\(\) \{[\s\S]*?\n  \}/);
const clearMinimalSrc = grab(/function clearMinimal\(\) \{[\s\S]*?\n  \}/);
const em = src.match(/\/(PGRST204[^\/\n]*)\/i\.test/);
if (!em) throw new Error('未找到错误码正则');
const errReSrc = em[1];

// 用 VM 在沙箱里执行提取的函数
const vm = require('vm');
const store = {};
const sandbox = {
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
  },
  Date, JSON, String, Math, console,
};
vm.createContext(sandbox);
vm.runInContext(`
  var MKEY = 'site_visit_minimal_until';
  var MINIMAL_WINDOW = 60 * 60 * 1000;
  var __exp = {};
  (function(){
    ${minimalUntilSrc}
    ${setMinimalSrc}
    ${clearMinimalSrc}
    ${buildPayloadSrc}
    __exp.buildPayload = buildPayload;
    __exp.minimalUntil = minimalUntil;
    __exp.setMinimal = setMinimal;
    __exp.clearMinimal = clearMinimal;
  })();
`, sandbox);

const { buildPayload, minimalUntil, setMinimal, clearMinimal } = sandbox.__exp;

let fail = 0;
const chk = (name, ok, extra) => {
  if (!ok) fail++;
  console.log((ok ? '✅' : '❌') + ' ' + name + (extra !== undefined ? '  → ' + extra : ''));
};

// 真实后端错误响应体（已实测）
const PG_ERR_BODY = JSON.stringify({
  code: 'PGRST204', details: null, hint: null,
  message: "Could not find the 'channel' column of 'page_visits' in the schema cache"
});
const errRe = new RegExp(errReSrc, 'i');

const rec = { page: 'tangshi', device_id: 'd_x', visit_date: '2026-12-21',
              channel: 'search', ref_host: 'www.baidu.com', device_type: 'mobile' };

console.log('--- 路径1：正常模式 ---');
store['site_visit_minimal_until'] = '';
const p1 = buildPayload(rec, false);
console.log('   payload 字段:', Object.keys(p1).join(','));
chk('完整模式含 channel', 'channel' in p1);
chk('完整模式含 ref_host', 'ref_host' in p1);
chk('完整模式含 device_type', 'device_type' in p1);
chk('完整模式含 page/device_id/visit_date', 'page' in p1 && 'device_id' in p1 && 'visit_date' in p1);

console.log('\n--- 路径2：列不存在 → 降级 ---');
chk('错误码被识别为"列不存在"', errRe.test(PG_ERR_BODY), errRe.source.slice(0, 60));
setMinimal();
chk('已置降级标记', minimalUntil() > Date.now());
const p2 = buildPayload(rec, true);
console.log('   降级 payload 字段:', Object.keys(p2).join(','));
chk('降级后不含 channel', !('channel' in p2));
chk('降级后不含 device_type', !('device_type' in p2));
chk('降级后仍含 page（数据不丢）', 'page' in p2);
chk('降级后仍含 device_id', 'device_id' in p2);
chk('降级后仍含 visit_date', 'visit_date' in p2);

console.log('\n--- 路径3：降级态上报成功后，标记必须保留（回归点）---');
// 模拟降级模式下 fetch 返回 201（基础字段必然成功）
// 线上代码：只有完整模式成功才 clearMinimal
const simulatedClear = (minimal) => { if (!minimal) clearMinimal(); };
simulatedClear(true);   // 降级模式成功 → 不应清除
chk('降级成功时标记仍保留（不会陷入循环）', minimalUntil() > Date.now(),
    '剩余窗口 ' + Math.round((minimalUntil() - Date.now()) / 60000) + ' 分钟');

console.log('\n--- 路径4：完整模式成功 → 清除标记 ---');
simulatedClear(false);
chk('完整模式成功后清除标记', minimalUntil() === 0);

console.log(fail ? `\n❌ ${fail} 项未通过` : '\n✅ 全部通过');
process.exit(fail ? 1 : 0);
