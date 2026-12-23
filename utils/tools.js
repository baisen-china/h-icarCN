/**
 * 工具拾遗清单（小程序端共用数据源）
 *
 * 说明：个人主体小程序无法配置「业务域名」，web-view 无法加载 h-icar.cn，
 * 因此小程序端改为「引导页 + 二维码 + 复制链接」的方式使用这些 H5 工具。
 *
 * 二维码为全站唯一一张（线上 /qr/hub.png，本地 base64 兜底见 utils/qr-local.js）：
 *   统一指向 https://h-icar.cn/ ，该页面底部「工具拾遗」区包含全部 13 个工具入口，
 *   扫码一次即可看到并选择任意工具，无需为每个工具各生成一张二维码。
 *
 * 小程序端为降低审核风险：不展示教育类分组，13 个工具统一放在「工具拾遗」下；
 * 原「少儿学习」在数据源中改名为「个人工具」，仅作内部归类，不在小程序页面露出。
 * H5 线上分组由 docs/friend-links.js 独立维护，仍按少儿学习 / 信息查询 / 工具 / 游戏 四类展示。
 *
 * path   → H5 站内相对路径（web-view 直开模式下用）
 */
export const SITE_ORIGIN = 'https://h-icar.cn'

/**
 * 小程序端是否用 web-view 直接内嵌 H5。
 *
 * false（当前）：个人主体小程序无法配置「业务域名」，web-view 在真机会被拦截，
 *   统一走「引导页 + 二维码 + 复制链接」。
 *
 * 注意：为降低审核风险，pages/webview/webview 已从 pages.json 移除，
 *   pages/index/index.vue 的 goFriend() 也已去掉 webview 分支。
 *   若日后升级为企业/个体工商户主体并配好业务域名，需要三处同时恢复：
 *   ① 这里改 true；② pages.json 加回 webview 页面；③ goFriend() 加回 navigateTo 分支。
 */
export const USE_WEBVIEW = false

export const TOOLS = [
  // ── 个人工具（原少儿学习，小程序端不展示该分组名）──
  { key: 'tangshi',  path: '/tangshi/',  icon: '📖', title: '诗词记忆',         sub: '经典诗词 · 离线可用',     group: 'personal' },
  { key: 'math',     path: '/math/',     icon: '🧮', title: '加减法工具',       sub: '数字计算 · 快速练习',     group: 'personal' },
  { key: 'books',    path: '/books/',    icon: '📚', title: '读书角',           sub: '44 本中英文经典 · 在线阅读', group: 'personal' },
  { key: 'bishun',   path: '/bishun/',   icon: '✍️', title: '汉字笔顺',         sub: '任意汉字 · 笔画动画',     group: 'personal' },
  { key: 'earth',    path: '/earth/',    icon: '🌍', title: '3D 世界地球仪',    sub: '旋转地球 · 各国首都',     group: 'personal' },
  { key: 'sun',      path: '/sun/',      icon: '☀️', title: '3D 太阳系',        sub: '太阳系模拟 · 行星轨道',   group: 'personal' },
  // ── 信息查询 ──
  { key: 'plates',   path: '/plates/',   icon: '🚗', title: '车牌号查询',       sub: '31 省 · 422 条代号',     group: 'query' },
  { key: 'areas',    path: '/areas/',    icon: '🏘️', title: '县级行政区查询',   sub: '县级 + 乡镇级名录',      group: 'query' },
  { key: 'calendar', path: '/calendar/', icon: '📅', title: '中华万年历',       sub: '农历节气 · 黄历宜忌',     group: 'query' },
  { key: 'solar',    path: '/solar/',    icon: '🌾', title: '二十四节气',       sub: '节气图鉴 · 按季划分',     group: 'query' },
  // ── 工具 ──
  { key: 'jxc',      path: '/jxc/',      icon: '📦', title: '进销存系统',       sub: '本地部署 · 免费下载',     group: 'tool' },
  // ── 游戏 ──
  { key: 'game',     path: '/game/',     icon: '🎮', title: '码头枪战',         sub: '网页小游戏',             group: 'game' },
  { key: 'leidian',  path: '/leidian/',  icon: '⚡', title: '雷霆空战',         sub: '雷电3 · 网页小游戏',     group: 'game' }
]

/** 工具分组（顺序即展示顺序） */
export const TOOL_GROUPS = [
  { key: 'personal', icon: '🧰', title: '个人工具' },
  { key: 'query', icon: '🔎', title: '信息查询' },
  { key: 'tool',  icon: '🧰', title: '工具' },
  { key: 'game',  icon: '🎮', title: '游戏' }
]

/** 按 key 取工具；取不到时按 path 反查；再取不到返回 null */
export function findTool(key, path) {
  if (key) {
    const hit = TOOLS.find(t => t.key === key)
    if (hit) return hit
  }
  if (path) {
    const norm = path.replace(/^\/+/, '')
    const hit = TOOLS.find(t => t.path.replace(/^\/+/, '') === norm)
    if (hit) return hit
  }
  return null
}

/** 按 path 取工具（首页 goFriend 用） */
export function findToolByPath(path) {
  return findTool('', path)
}

/**
 * 扫码/复制后的落地页地址（统一入口）。
 * 打开站点首页，底部「工具拾遗」区可进入全部 13 个工具。
 */
export function toolUrl(tool) {
  return SITE_ORIGIN + '/'
}

/** 工具自身直链（web-view 直开模式下用） */
export function toolDirectUrl(tool) {
  return SITE_ORIGIN + tool.path
}

/** 统一二维码图片地址（真实 http(s) 图片，微信长按识别才能生效） */
export function toolQrUrl(tool) {
  return SITE_ORIGIN + '/qr/hub.png'
}

/** 统一二维码在本地兜底表（utils/qr-local.js）里的键名 */
export const QR_HUB_KEY = 'hub'
