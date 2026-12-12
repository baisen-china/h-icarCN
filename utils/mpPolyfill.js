/**
 * 微信小程序端浏览器 API 适配层
 *
 * supabase-js v2 默认依赖 fetch / AbortController / Headers 等浏览器全局对象，
 * 微信小程序运行时没有这些对象，会导致所有 PostgREST、Storage 请求直接失败。
 * 这里用 uni.request 实现等价能力，并在创建 supabase client 之前挂到全局。
 *
 * 本文件仅在 MP-WEIXIN 端被 import（见 utils/supabase.js、main.ts），
 * 且带运行时环境守卫，即使被误打进 H5 包也不会改变 H5 行为。
 */

// 注意：微信开发者工具里 window 对象是存在的，不能用 window 是否定义来判断环境。
// 只用 wx/uni 是否存在来识别小程序运行时，否则工具里适配层不会装载，URL/fetch 全失效。
const isMpRuntime = typeof wx !== 'undefined' && typeof uni !== 'undefined'

function normalizeHeaders(input) {
  const out = {}
  if (!input) return out
  if (typeof input.forEach === 'function') {
    input.forEach((v, k) => { out[String(k).toLowerCase()] = v })
  } else if (Array.isArray(input)) {
    input.forEach(([k, v]) => { out[String(k).toLowerCase()] = v })
  } else {
    Object.keys(input).forEach(k => { out[k.toLowerCase()] = input[k] })
  }
  return out
}

/** 把 uni.request 的返回值包装成符合 Response 接口的对象 */
function makeResponse(res) {
  const raw = typeof res.data === 'string'
    ? res.data
    : (res.data == null ? '' : JSON.stringify(res.data))
  const header = normalizeHeaders(res.header || {})
  const status = res.statusCode || 0
  const headers = {
    get: (k) => {
      const v = header[String(k).toLowerCase()]
      return v === undefined ? null : v
    },
    has: (k) => Object.prototype.hasOwnProperty.call(header, String(k).toLowerCase()),
    forEach: (fn) => Object.keys(header).forEach(k => fn(header[k], k)),
    keys: () => Object.keys(header)[Symbol.iterator](),
    values: () => Object.values(header)[Symbol.iterator](),
    entries: () => Object.entries(header)[Symbol.iterator]()
  }
  const response = {
    ok: status >= 200 && status < 300,
    status,
    statusText: '',
    headers,
    url: '',
    redirected: false,
    type: 'basic',
    bodyUsed: false,
    text: async () => raw,
    json: async () => JSON.parse(raw),
    arrayBuffer: async () => {
      if (res.data instanceof ArrayBuffer) return res.data
      throw new Error('arrayBuffer() is not supported by mpFetch')
    },
    blob: async () => { throw new Error('blob() is not supported by mpFetch') },
    clone: () => makeResponse(res)
  }
  return response
}

/** 微信 wx.request 只接受 string / object / ArrayBuffer，TypedArray 需还原成 ArrayBuffer */
function normalizeBody(body) {
  if (body == null) return undefined
  if (typeof body === 'string' || typeof body === 'object') {
    if (ArrayBuffer.isView(body)) {
      return body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength)
    }
    if (body instanceof ArrayBuffer) return body
  }
  return body
}

export function mpFetch(input, init = {}) {
  const isStringInput = typeof input === 'string'
  const url = isStringInput ? input : ((input && input.url) || '')
  const method = String(init.method || (input && input.method) || 'GET').toUpperCase()
  const header = normalizeHeaders(init.headers || (input && input.headers) || {})
  const data = normalizeBody(init.body !== undefined ? init.body : (input && input.body))
  const signal = init.signal || (input && input.signal)

  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      const e = new Error('The operation was aborted')
      e.name = 'AbortError'
      return reject(e)
    }
    const task = uni.request({
      url,
      method,
      header,
      data,
      // 禁止 wx 自动 JSON.parse，保证 text() / json() 能拿到原始响应体
      dataType: 'text',
      responseType: 'text',
      success: (res) => resolve(makeResponse(res)),
      fail: (err) => reject(new Error((err && err.errMsg) || 'mpFetch network error'))
    })
    if (signal && typeof signal.addEventListener === 'function' && task && typeof task.abort === 'function') {
      signal.addEventListener('abort', () => {
        try { task.abort() } catch (e) { /* ignore */ }
        const e = new Error('The operation was aborted')
        e.name = 'AbortError'
        reject(e)
      })
    }
  })
}

class MpAbortSignal {
  constructor() {
    this.aborted = false
    this.onabort = null
    this._listeners = []
  }
  addEventListener(type, fn) {
    if (type === 'abort' && typeof fn === 'function') this._listeners.push(fn)
  }
  removeEventListener(type, fn) {
    if (type !== 'abort') return
    this._listeners = this._listeners.filter(f => f !== fn)
  }
  dispatchEvent() {
    this.aborted = true
    this._listeners.slice().forEach(fn => fn())
    if (typeof this.onabort === 'function') this.onabort()
  }
}

class MpAbortController {
  constructor() { this.signal = new MpAbortSignal() }
  abort() { this.signal.dispatchEvent() }
}

class MpHeaders {
  constructor(init) { this._map = normalizeHeaders(init) }
  get(k) { const v = this._map[String(k).toLowerCase()]; return v === undefined ? null : v }
  has(k) { return Object.prototype.hasOwnProperty.call(this._map, String(k).toLowerCase()) }
  set(k, v) { this._map[String(k).toLowerCase()] = String(v) }
  append(k, v) { this.set(k, v) }
  delete(k) { delete this._map[String(k).toLowerCase()] }
  forEach(fn) { Object.keys(this._map).forEach(k => fn(this._map[k], k)) }
}

/**
 * 轻量 URL 实现：只需覆盖 supabase-js 校验/拼接所需的属性即可。
 * 微信小程序内核里的 URL 要么是空壳、要么 new URL() 会抛错，
 * 导致最新版 supabase-js 在 createClient 时报
 * "Invalid supabaseUrl: Provided URL is malformed." 并让整个 app.js 崩溃（页面空白）。
 */
class MpURL {
  constructor(input, base) {
    let raw = String(input == null ? '' : input).trim()
    const absRe = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i
    if (base && !absRe.test(raw)) {
      // 相对路径：supabase-js 里主要是 new URL(path, this.url)
      const baseStr = String(base)
      const bm = absRe.exec(baseStr)
      if (bm) {
        const origin = bm[1] + '://' + bm[2]
        const basePath = bm[3] || '/'
        if (raw.startsWith('?')) raw = origin + basePath + raw
        else if (raw.startsWith('#')) raw = origin + basePath + (bm[4] || '') + raw
        else {
          const slash = baseStr.indexOf('/', baseStr.indexOf('://') + 3)
          const dir = slash < 0 ? '/' : baseStr.slice(0, slash + 1)
          raw = dir + raw
        }
      }
    }
    const m = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i.exec(raw)
    if (!m) throw new Error('Invalid URL: ' + raw)
    const scheme = m[1] || 'https'
    const authority = m[2] || ''
    this.protocol = scheme.toLowerCase() + ':'
    this.host = authority
    this.hostname = authority.split(':')[0]
    const pm = /:(\d+)$/.exec(authority)
    this.port = pm ? pm[1] : ''
    this.pathname = m[3] || '/'
    this.search = m[4] || ''
    this.hash = m[5] || ''
    this.origin = scheme.toLowerCase() + '://' + authority

    const params = {}
    const q = this.search.replace(/^\?/, '')
    if (q) q.split('&').forEach(pair => {
      if (!pair) return
      const idx = pair.indexOf('=')
      const k = decodeURIComponent(idx < 0 ? pair : pair.slice(0, idx))
      const v = idx < 0 ? '' : decodeURIComponent(pair.slice(idx + 1))
      ;(params[k] = params[k] || []).push(v)
    })
    this.__params = params
    const self = this
    const sync = () => {
      const parts = []
      Object.keys(params).forEach(k => params[k].forEach(v => {
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v))
      }))
      self.search = parts.length ? '?' + parts.join('&') : ''
      self.href = self.origin + self.pathname + self.search + self.hash
    }
    this.searchParams = {
      get: (k) => (params[k] && params[k][0]) || null,
      has: (k) => Object.prototype.hasOwnProperty.call(params, k),
      set: (k, v) => { params[k] = [String(v)]; sync() },
      append: (k, v) => { (params[k] = params[k] || []).push(String(v)); sync() },
      delete: (k) => { delete params[k]; sync() },
      forEach: (fn) => Object.keys(params).forEach(k => params[k].forEach(v => fn(v, k))),
      keys: () => Object.keys(params)[Symbol.iterator](),
      toString: () => self.search.replace(/^\?/, '')
    }
    this.href = this.origin + this.pathname + this.search + this.hash
  }
  toString() { return this.href }
  toJSON() { return this.href }
}

/** 小程序端始终用 MpURL 覆盖全局 URL：原生 URL 在真机上是空壳，在开发者工具里行为也不完整 */
function ensureUrl() {
  const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof global !== 'undefined' ? global : {})
  const OriginalURL = g.URL
  const UrlCtor = function (input, base) { return new MpURL(input, base) }
  UrlCtor.prototype = MpURL.prototype
  if (OriginalURL) {
    try { UrlCtor.createObjectURL = OriginalURL.createObjectURL } catch (e) {}
    try { UrlCtor.revokeObjectURL = OriginalURL.revokeObjectURL } catch (e) {}
  }
  // 小程序真机里 URL 可能是只读全局属性，普通赋值会静默失败；
  // 用 defineProperty 强制覆盖，失败也不抛错（由 supabase.js 的降级客户端兜底）
  try {
    Object.defineProperty(g, 'URL', { value: UrlCtor, configurable: true, writable: true })
  } catch (e) {
    try { g.URL = UrlCtor } catch (e2) { /* 忽略，交给降级客户端 */ }
  }
}

if (isMpRuntime) {
  const g = (typeof globalThis !== 'undefined') ? globalThis : (typeof global !== 'undefined' ? global : {})
  ensureUrl()
  if (typeof g.fetch !== 'function') g.fetch = mpFetch
  if (typeof g.AbortController === 'undefined') g.AbortController = MpAbortController
  if (typeof g.Headers === 'undefined') g.Headers = MpHeaders
}
