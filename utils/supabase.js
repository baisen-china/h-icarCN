import { createClient } from '@supabase/supabase-js'
// #ifdef MP-WEIXIN
// 小程序端没有 fetch / AbortController，需在创建 client 前装载适配层
import { mpFetch } from '@/utils/mpPolyfill.js'
// #endif

const SUPABASE_URL = 'https://etxxigwpnhjjbebybdoz.supabase.co'
const SUPABASE_KEY = 'sb_publishable_T1_-nzc4lAerAdUEY00ReA_LS38yxV-'

/**
 * 降级客户端：小程序真机若因 URL/fetch 等环境差异导致 createClient 抛错，
 * 不能让异常冒泡到 app.js（否则整页空白、所有页面未注册）。
 * 这里提供一个"空操作但可链式调用"的替身，保证 App 正常启动、页面正常显示，
 * 数据相关功能暂时返回空结果，不影响界面框架与本地功能。
 */
function makeFallbackClient() {
  const emptyResult = { data: [], error: null, count: 0, status: 200, statusText: 'OK' }
  const noop = () => Promise.resolve(emptyResult)
  const query = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'then') return (resolve) => Promise.resolve(emptyResult).then(resolve)
      if (prop === 'catch') return () => Promise.resolve(emptyResult)
      if (prop === 'finally') return (fn) => Promise.resolve(emptyResult).finally(fn)
      if (prop === 'data' || prop === 'error' || prop === 'count') return emptyResult[prop]
      return () => query
    }
  })
  return {
    from: () => query,
    rpc: () => noop(),
    channel: () => ({ on: () => ({ subscribe: () => {} }), subscribe: () => {} }),
    removeChannel: () => {},
    auth: {
      getSession: () => noop(),
      getUser: () => noop(),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: () => noop(),
      signUp: () => noop(),
      signOut: () => noop()
    },
    storage: {
      from: () => ({
        upload: () => noop(),
        download: () => noop(),
        getPublicUrl: (p) => ({ data: { publicUrl: p || '' } }),
        remove: () => noop(),
        list: () => noop()
      })
    }
  }
}

function safeCreateClient() {
  try {
    // #ifdef MP-WEIXIN
    return createClient(SUPABASE_URL, SUPABASE_KEY, {
      global: { fetch: mpFetch },
      auth: { persistSession: false, autoRefreshToken: false }
    })
    // #endif
    // #ifndef MP-WEIXIN
    return createClient(SUPABASE_URL, SUPABASE_KEY)
    // #endif
  } catch (e) {
    console.warn('[supabase] createClient 失败，已启用降级客户端：', e && e.message)
    return makeFallbackClient()
  }
}

export const supabase = safeCreateClient()

// 生成终端唯一ID
export function getDeviceId() {
  const key = 'manhole_device_id'
  let id = uni.getStorageSync(key)
  if (!id) {
    id = 'd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10)
    uni.setStorageSync(key, id)
  }
  return id
}