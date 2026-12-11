/**
 * 用 qrcode-reader 反向解码 docs/qr/*.png，验证二维码内容正确。
 * 这是一次独立验证：生成用的是 qrcode-generator，解码用的是 qrcode-reader（不同实现）。
 */
const fs = require('fs')
const path = require('path')
const jsQR = require('jsqr')

const BASE = path.join(__dirname, '..')
const QR_DIR = path.join(BASE, 'docs', 'qr')
const EXPECT = {
  hub: 'https://h-icar.cn/'
}

// qrcode-reader 需要 RGBA 原始像素，这里手写最小 PNG 解码（仅支持本脚本生成的 8bit 灰度 PNG）
const zlib = require('zlib')

function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not png')
  let off = 8
  let width = 0, height = 0, bitDepth = 0, colorType = 0
  const idat = []
  while (off < buf.length) {
    const len = buf.readUInt32BE(off)
    const type = buf.toString('ascii', off + 4, off + 8)
    const data = buf.slice(off + 8, off + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') break
    off += 12 + len
  }
  if (bitDepth !== 8) throw new Error('unsupported bit depth ' + bitDepth)
  const channels = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 6 ? 4 : 0
  if (!channels) throw new Error('unsupported color type ' + colorType)

  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const out = Buffer.alloc(width * height * 4, 255)
  let prev = Buffer.alloc(stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const line = Buffer.from(raw.slice(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride))
    // 反滤波
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? line[i - channels] : 0
      const b = prev[i]
      const c = i >= channels ? prev[i - channels] : 0
      let v = line[i]
      if (filter === 1) v = (v + a) & 255
      else if (filter === 2) v = (v + b) & 255
      else if (filter === 3) v = (v + ((a + b) >> 1)) & 255
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
        v = (v + pr) & 255
      }
      line[i] = v
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      if (channels === 1) {
        const g = line[x]
        out[o] = out[o + 1] = out[o + 2] = g
      } else {
        out[o] = line[x * channels]
        out[o + 1] = line[x * channels + 1]
        out[o + 2] = line[x * channels + 2]
      }
      out[o + 3] = 255
    }
    prev = line
  }
  return { width, height, data: out }
}

let pass = 0, fail = 0
for (const [key, expect] of Object.entries(EXPECT)) {
  const file = path.join(QR_DIR, key + '.png')
  if (!fs.existsSync(file)) { console.log('MISSING ' + key); fail++; continue }
  const img = decodePNG(fs.readFileSync(file))
  const qr = jsQR(img.data, img.width, img.height)
  const got = qr && qr.data
  const ok = got === expect
  ok ? pass++ : fail++
  console.log((ok ? 'OK   ' : 'FAIL ') + key.padEnd(10) + ' ' + img.width + 'x' + img.height + '  ' + got + (ok ? '' : '  != ' + expect))
}
console.log('\n通过 ' + pass + ' / ' + (pass + fail))
process.exit(fail ? 1 : 0)
