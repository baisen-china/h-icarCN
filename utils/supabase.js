// #ifdef MP-WEIXIN
// 小程序真机不提供可写的 URL/Headers/fetch 全局对象，@supabase/supabase-js
// 会在 createClient 阶段抛错并静默降级为空客户端（列表全 0 赞、访问量 0）。
// 小程序端统一使用基于 uni.request 的 REST 客户端，彻底绕开浏览器 API 依赖。
import { supabase as mpSupabase } from './mpSupabase.js'
export const supabase = mpSupabase
// #endif

// #ifndef MP-WEIXIN
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://etxxigwpnhjjbebybdoz.supabase.co'
const SUPABASE_KEY = 'sb_publishable_T1_-nzc4lAerAdUEY00ReA_LS38yxV-'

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
    return createClient(SUPABASE_URL, SUPABASE_KEY)
  } catch (e) {
    console.warn('[supabase] createClient 失败，已启用降级客户端：', e && e.message)
    return makeFallbackClient()
  }
}

export const supabase = safeCreateClient()
// #endif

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
