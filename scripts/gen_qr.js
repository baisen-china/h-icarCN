/**
 * 生成「工具拾遗」统一入口二维码
 * 输出：qrcode/modules.json  { hub: { url, size, rows:[[0|1,...]] } }
 * 供 render_qr.py 渲染成 PNG
 *
 * 说明：2026-12 起改为单张统一二维码，指向站点首页 https://h-icar.cn/
 * 首页底部「工具拾遗」九宫格包含全部 10 个工具入口，扫码一次即可选工具，
 * 避免为每个工具各生成一张二维码、分别落到不同页面。
 */
const fs = require('fs')
const path = require('path')
const qrcode = require('qrcode-generator')

const SITE = 'https://h-icar.cn'
const TARGET = SITE + '/'

const qr = qrcode(0, 'M') // typeNumber=0 自动选版本，纠错等级 M
qr.addData(TARGET)
qr.make()
const size = qr.getModuleCount()
const rows = []
for (let r = 0; r < size; r++) {
  const row = []
  for (let c = 0; c < size; c++) row.push(qr.isDark(r, c) ? 1 : 0)
  rows.push(row)
}

const out = { hub: { url: TARGET, size, rows } }
console.log(`hub ${size}x${size}  ${TARGET}`)

const dir = path.join(__dirname, 'qrcode')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'modules.json'), JSON.stringify(out))
console.log('\n已写出 qrcode/modules.json')
