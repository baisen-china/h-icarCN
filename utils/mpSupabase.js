/**
 * 微信小程序专用 Supabase REST 客户端
 *
 * 背景：小程序真机缺少/只读 URL、Headers、fetch 等浏览器全局对象，
 * 官方 @supabase/supabase-js 在 createClient 时会因 `new URL()` 抛错
 * （"Invalid supabaseUrl: Provided URL is malformed."），使整条数据链路
 * 静默降级为空客户端：列表走本地兜底、访问量 Number([]) === 0。
 *
 * 本模块只用 uni.request 直连 Supabase PostgREST / Storage API，
 * 不依赖任何浏览器全局对象，接口与项目用到的 supabase-js 子集保持一致。
 */

const BASE = 'https://etxxigwpnhjjbebybdoz.supabase.co'
const KEY = 'sb_publishable_T1_-nzc4lAerAdUEY00ReA_LS38yxV-'

/** 常规 filter 值：PostgREST 直接接受裸值，不能加引号（eq."approved" 会匹配不到） */
function plainVal(v) {
  if (v === null || v === undefined) return 'null'
  return String(v)
}

/** in.(...) 列表中的字符串元素：需转义逗号与括号 */
function listVal(v) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  return '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/,/g, '\\,').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + '"'
}

/** PostgREST filter 值：保留语法字符 `, ( )`，其余做 URL 编码 */
function encodeFilter(v) {
  return encodeURIComponent(v).replace(/%2C/g, ',').replace(/%28/g, '(').replace(/%29/g, ')')
}

function encodeSegments(path) {
  return String(path || '').split('/').map(encodeURIComponent).join('/')
}

function parseCount(header) {
  const cr = (header && (header['content-range'] || header['Content-Range'])) || ''
  const m = /\/(\d+)$/.exec(cr)
  return m ? Number(m[1]) : null
}

function rawRequest(method, path, opts) {
  opts = opts || {}
  return new Promise((resolve) => {
    const header = {
      apikey: KEY,
      Authorization: 'Bearer ' + KEY,
      'Content-Type': 'application/json'
    }
    if (opts.accept) header['Accept'] = opts.accept
    if (opts.prefer) header['Prefer'] = opts.prefer
    if (opts.contentType) header['Content-Type'] = opts.contentType
    if (opts.header) Object.keys(opts.header).forEach(k => { header[k] = opts.header[k] })

    uni.request({
      url: BASE + path,
      method: method,
      header: header,
      data: opts.data,
      dataType: 'text',
      success(res) {
        let data = res.data
        if (typeof data === 'string' && data) {
          try { data = JSON.parse(data) } catch (e) { /* 保留原始文本 */ }
        }
        const count = parseCount(res.header)
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ data, error: null, count, status: res.statusCode, statusText: 'OK' })
        } else {
          const raw = (data && (data.message || data.hint || data.error)) || data
          const error = typeof raw === 'string'
            ? { message: raw, code: data && data.code, details: data && data.details }
            : (raw && typeof raw === 'object' ? raw : { message: 'HTTP ' + res.statusCode })
          console.warn('[mpSupabase] ' + method + ' ' + path + ' 失败 ' + res.statusCode + '：' + error.message)
          resolve({ data: null, error, count: null, status: res.statusCode })
        }
      },
      fail(err) {
        const msg = (err && err.errMsg) || 'mpSupabase network error'
        console.error('[mpSupabase] ' + method + ' ' + path + ' 网络失败：' + msg)
        resolve({ data: null, error: { message: msg }, count: null, status: 0 })
      }
    })
  })
}

function buildSelectParams(state) {
  const parts = ['select=' + encodeURIComponent(state.select)]
  Object.keys(state.filters).forEach(k => {
    parts.push(encodeURIComponent(k) + '=' + encodeFilter(state.filters[k]))
  })
  if (state.order) parts.push('order=' + encodeURIComponent(state.order))
  if (state.limit !== null && state.limit !== undefined) parts.push('limit=' + Number(state.limit))
  if (state.offset !== null && state.offset !== undefined) parts.push('offset=' + Number(state.offset))
  return parts.join('&')
}

function createQuery(table) {
  const state = {
    select: '*',
    filters: {},
    order: '',
    limit: null,
    offset: null,
    head: false,
    single: false,
    method: 'GET',
    body: undefined,
    prefer: ''
  }

  function run() {
    const basePath = '/rest/v1/' + encodeURIComponent(table)
    let method = state.method
    let path = basePath
    let accept = state.single ? 'application/vnd.pgrst.object+json' : ''
    let prefer = state.prefer
    let data = state.body
    let header = null

    if (method === 'GET' || method === 'HEAD') {
      path += '?' + buildSelectParams(state)
      if (method === 'HEAD') header = { Prefer: 'count=exact' }
    } else {
      const f = Object.keys(state.filters)
      if (f.length) {
        path += '?' + f.map(k => encodeURIComponent(k) + '=' + encodeFilter(state.filters[k])).join('&')
      }
      if (!prefer) prefer = 'return=representation'
    }
    return rawRequest(method, path, { data, accept, prefer, header })
  }

  const q = {
    select(cols, options) {
      state.select = cols || '*'
      if (options && options.head) state.head = true
      return q
    },
    eq(k, v) { state.filters[k] = 'eq.' + plainVal(v); return q },
    neq(k, v) { state.filters[k] = 'neq.' + plainVal(v); return q },
    gt(k, v) { state.filters[k] = 'gt.' + plainVal(v); return q },
    gte(k, v) { state.filters[k] = 'gte.' + plainVal(v); return q },
    lt(k, v) { state.filters[k] = 'lt.' + plainVal(v); return q },
    lte(k, v) { state.filters[k] = 'lte.' + plainVal(v); return q },
    is(k, v) { state.filters[k] = 'is.' + v; return q },
    not(k, op, v) { state.filters[k] = 'not.' + op + '.' + plainVal(v); return q },
    in(k, arr) {
      state.filters[k] = 'in.(' + (arr || []).map(listVal).join(',') + ')'
      return q
    },
    order(col, options) {
      const dir = options && options.ascending === false ? 'desc' : 'asc'
      const nulls = options && options.nullsFirst === true
        ? '.nullsfirst'
        : (options && options.nullsFirst === false ? '.nullslast' : '')
      state.order = col + '.' + dir + nulls
      return q
    },
    limit(n) { state.limit = n; return q },
    offset(n) { state.offset = n; return q },
    single() { state.single = true; return q },
    maybeSingle() { state.single = true; return q },
    insert(rows) { state.method = 'POST'; state.body = rows; return q },
    upsert(rows) {
      state.method = 'POST'
      state.body = rows
      state.prefer = 'resolution=merge-duplicates,return=representation'
      return q
    },
    update(patch) { state.method = 'PATCH'; state.body = patch; return q },
    delete() { state.method = 'DELETE'; return q },
    then(onFulfilled, onRejected) {
      const method = state.head ? 'HEAD' : state.method
      const saved = state.method
      state.method = method
      const p = run()
      state.method = saved
      return p.then(onFulfilled, onRejected)
    },
    catch(onRejected) { return this.then(null, onRejected) },
    finally(fn) { return this.then().finally(fn) }
  }
  return q
}

const storage = {
  from(bucket) {
    return {
      upload(path, body, options) {
        let data = body
        if (body && (body instanceof Uint8Array || ArrayBuffer.isView(body))) {
          data = body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength)
        }
        return rawRequest('POST', '/storage/v1/object/' + encodeURIComponent(bucket) + '/' + encodeSegments(path), {
          data,
          contentType: (options && options.contentType) || 'application/octet-stream'
        })
      },
      getPublicUrl(path) {
        return {
          data: {
            publicUrl: BASE + '/storage/v1/object/public/' + encodeURIComponent(bucket) + '/' + encodeSegments(path)
          }
        }
      }
    }
  }
}

export const supabase = {
  from: createQuery,
  rpc(name, params) {
    return rawRequest('POST', '/rest/v1/rpc/' + encodeURIComponent(name), { data: params || {} })
  },
  storage
}

export default supabase
