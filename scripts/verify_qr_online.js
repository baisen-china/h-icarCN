/**
 * 校验「线上」二维码：从 h-icar.cn 拉取 docs/qr/hub.png 并反向解码，
 * 确认线上这张图确实指向 https://h-icar.cn/ 。
 *
 * 用法：node scripts/verify_qr_online.js
 */
const fs = require('fs')
const path = require('path')
const os = require('os')
const https = require('https')
const jsQR = require('jsqr')

const URL = 'https://h-icar.cn/qr/hub.png'
const EXPECT = 'https://h-icar.cn/'

function download(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'workbuddy-verify' } }, res => {
      if (res.statusCode !== 200) {
        res.resume()
        return reject(new Error('HTTP ' + res.statusCode))
      }
      const chunks = []
      res.on('data', c => chunks.push(c))
      res.on('end', () => resolve(Buffer.concat(chunks)))
    }).on('error', reject)
  })
}

// 最小 PNG 解码（仅支持 8bit 灰度 / RGB / RGBA）
const zlib = require('zlib')
function decodePNG(buf) {
  let off = 8, width = 0, height = 0, bitDepth = 0, colorType = 0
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
    }
    if (type === 'IDAT') idat.push(data)
    if (type === 'IEND') break
    off += 12 + len
  }
  if (bitDepth !== 8) throw new Error('unsupported bit depth ' + bitDepth)
  const ch = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 6 ? 4 : 0
  if (!ch) throw new Error('unsupported color type ' + colorType)
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = width * ch
  const out = Buffer.alloc(width * height * 4, 255)
  let prev = Buffer.alloc(stride)
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]
    const line = Buffer.from(raw.slice(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride))
    for (let i = 0; i < stride; i++) {
      const a = i >= ch ? line[i - ch] : 0
      const b = prev[i]
      const c = i >= ch ? prev[i - ch] : 0
      let v = line[i]
      if (f === 1) v = (v + a) & 255
      else if (f === 2) v = (v + b) & 255
      else if (f === 3) v = (v + ((a + b) >> 1)) & 255
      else if (f === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
      line[i] = v
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4
      if (ch === 1) {
        const g = line[x]
        out[o] = out[o + 1] = out[o + 2] = g
      } else {
        out[o] = line[x * ch]
        out[o + 1] = line[x * ch + 1]
        out[o + 2] = line[x * ch + 2]
      }
      out[o + 3] = 255
    }
    prev = line
  }
  return { width, height, data: out }
}

download(URL).then(buf => {
  const img = decodePNG(buf)
  const qr = jsQR(img.data, img.width, img.height)
  const got = qr && qr.data
  console.log('线上图片: %s  %dx%d  %d bytes', URL, img.width, img.height, buf.length)
  console.log('解码内容: %s', got)
  console.log('期望内容: %s', EXPECT)
  console.log(got === EXPECT ? '✓ 通过' : '✗ 失败')
  process.exit(got === EXPECT ? 0 : 1)
}).catch(e => {
  console.error('拉取失败:', e.message)
  process.exit(1)
})
