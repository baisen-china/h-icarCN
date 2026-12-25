<template>
  <view class="page">
    <!-- 身份条 + 地图入口（昵称条仅 H5，小程序为纯浏览版） -->
    <view class="topbar">
      <button class="mapbtn" @click="goMap">🗺️ 地图</button>
      <!-- #ifdef H5 -->
      <IdentityBar @change="onNameChange" />
      <!-- #endif -->
    </view>

    <!-- #ifdef MP-WEIXIN -->
    <!-- 小程序核心功能：数据概览 + 关键词搜索，保证审核打开即有实质内容 -->
    <view class="dash">
      <view class="dash-item"><text class="dash-num">{{ stats.total }}</text><text class="dash-label">收录井盖</text></view>
      <view class="dash-item"><text class="dash-num">{{ stats.provinces }}</text><text class="dash-label">覆盖省份</text></view>
      <view class="dash-item"><text class="dash-num">{{ stats.oldest }}</text><text class="dash-label">最早年份</text></view>
      <view class="dash-item"><text class="dash-num">{{ stats.newest }}</text><text class="dash-label">最新年份</text></view>
    </view>
    <view class="search-box">
      <text class="search-icon">🔍</text>
      <input class="search-input" v-model="keyword" placeholder="搜索省份 / 材质 / 年份 / 铭文" placeholder-class="search-placeholder" confirm-type="search" />
      <text class="search-clear" v-if="keyword" @click="keyword = ''">✕</text>
    </view>
    <!-- #endif -->

    <!-- 筛选 -->
    <view class="filter">
      <picker mode="selector" :range="provinces" @change="onProvinceChange">
        <view class="picker">{{ province || '全部省份' }}</view>
      </picker>
      <picker mode="selector" :range="years" @change="onYearChange">
        <view class="picker">{{ year || '全部年份' }}</view>
      </picker>
      <picker mode="selector" :range="sortOptions" @change="onSortChange">
        <view class="picker">{{ sortLabel }}</view>
      </picker>
    </view>

    <!-- 首页排行快捷开关（H5）：最老 / 点赞 / 最新，与筛选栏排序联动 -->
    <!-- #ifdef H5 -->
    <view class="rank-switch">
      <text class="rank-tip">🏆 排行</text>
      <text class="rank-chip" :class="{ on: sort === 'age_desc' }" @click="setSort('age_desc', '最老优先')">🕰️ 最老</text>
      <text class="rank-chip" :class="{ on: sort === 'likes_desc' }" @click="setSort('likes_desc', '点赞最多')">👍 点赞</text>
      <text class="rank-chip" :class="{ on: sort === 'created' }" @click="setSort('created', '最近上传')">🆕 最新</text>
    </view>
    <!-- #endif -->

    <!-- 列表 -->
    <view class="list" v-if="visibleList.length">
      <view class="card" v-for="item in visibleList" :key="item.id" @click="goDetail(item)">
        <image v-if="item.image_url" :src="item.image_url" mode="aspectFill" class="thumb" @error="onImgError(item)" />
        <view v-else class="thumb thumb-empty">无图</view>
        <view class="info">
          <text class="title"><text v-if="medals[item.id] && medals[item.id].icon">{{ medals[item.id].icon }} </text>📍 {{ item.province || '未知' }} {{ item.city || '' }} {{ item.district || '' }}</text>
          <text class="meta">年份：{{ item.install_year || '未知' }} ｜ 材质：{{ item.material || '未知' }}</text>
          <text class="meta inscription" v-if="item.inscription">铭文：{{ item.inscription }}</text>
          <!-- #ifdef H5 -->
          <text class="meta">上传者：{{ item.display_name || '匿名' }}</text>
          <!-- #endif -->
          <text class="age" v-if="item.install_year">年龄：{{ currentYear - item.install_year }} 年</text>
          <view class="like-mini" @click.stop="doLike(item)">
            <text :class="{ on: likedToday(item.id) }">👍 {{ likeCounts[item.id] || 0 }}</text>
            <text class="like-tip">{{ likedToday(item.id) ? '今日已赞' : '点赞' }}</text>
          </view>
          <view class="he-bar">
            <!-- #ifdef H5 -->
            <text class="he-comments">💬 跟帖 {{ commentCounts[item.id] || 0 }}</text>
            <!-- #endif -->
            <text class="he-detail" @click.stop="goDetail(item)">查看详情 →</text>
          </view>
        </view>
      </view>
    </view>
    <view class="empty" v-else>暂无数据</view>

    <view class="visit">🌐 累计访问 {{ visitError ? '—' : visitCount + ' 次' }}</view>

    <!-- 关于我们入口 -->
    <view class="about" @click="goAbout">
      <text>👤 关于我们 · 联系邮箱 24028@qq.com</text>
    </view>

    <!-- 小程序端不展示工具入口：避免被判空壳/导流，首页聚焦井盖核心功能 -->
    <!-- #ifndef MP-WEIXIN -->
    <view class="friend-section">
      <view class="friend-heading">🔗 工具拾遗</view>
      <view class="friend-group" v-for="grp in toolGroups" :key="grp.key">
        <view class="friend-group-title">
          <text class="friend-group-ico">{{ grp.icon }}</text>
          <text class="friend-group-name">{{ grp.title }}</text>
          <text class="friend-group-count">{{ grp.tools.length }} 个</text>
        </view>
        <view class="friend-grid">
          <view class="friend-link" v-for="tool in grp.tools" :key="tool.key" @click="goFriend(tool.path)">
            <text class="friend-icon">{{ tool.icon }}</text>
            <text class="friend-title">{{ tool.title }}</text>
            <text class="friend-sub">{{ tool.sub }}</text>
          </view>
        </view>
      </view>
    </view>
    <!-- #endif -->

  </view>
</template>

<script>
import { supabase } from '@/utils/supabase.js'
// #ifdef H5
import IdentityBar from '@/components/IdentityBar/IdentityBar.vue'
// #endif
import { computeMedals } from '@/utils/medal.js'
import { isLikedToday, markLikedToday, likeManhole, fetchLikeCounts } from '@/utils/like.js'
// #ifdef H5
import { TOOLS, TOOL_GROUPS } from '@/utils/tools.js'
// #endif
import { FALLBACK_MANHOLES } from '@/utils/fallback-manholes.js'

export default {
  // #ifdef H5
  components: { IdentityBar },
  // #endif
  data() {
    return {
      list: [],
      medals: {},
      provinces: ['全部省份'],
      province: '',
      years: ['全部年份'],
      year: '',
      sort: 'created',
      sortOptions: ['最老优先', '最新优先', '点赞最多', '最近上传'],
      sortLabel: '最近上传',
      currentYear: new Date().getFullYear(),
      visitCount: 0,
      visitError: false,
      likeCounts: {},
      commentCounts: {},
      // #ifdef H5
      tools: TOOLS,
      toolGroups: TOOL_GROUPS.map(function (g) {
        return {
          key: g.key,
          icon: g.icon,
          title: g.title,
          tools: TOOLS.filter(function (t) { return t.group === g.key })
        }
      }).filter(function (g) { return g.tools.length > 0 }),
      // #endif
      keyword: ''
    }
  },
  computed: {
    visibleList() {
      const k = this.keyword.trim().toLowerCase()
      let rows = k
        ? this.list.filter(function (m) {
            return [m.province, m.city, m.district, m.material, m.inscription, m.install_year]
              .filter(Boolean).join(' ').toLowerCase().indexOf(k) !== -1
          })
        : this.list
      // 点赞榜按实时点赞数本地排序，点赞数返回后自动重排
      if (this.sort === 'likes_desc') {
        const counts = this.likeCounts
        rows = rows.slice().sort(function (a, b) {
          return (Number(counts[b.id]) || 0) - (Number(counts[a.id]) || 0)
        })
      }
      return rows
    },
    stats() {
      const years = this.list.map(function (m) { return m.install_year }).filter(Boolean)
      const provinces = new Set(this.list.map(function (m) { return m.province }).filter(Boolean))
      return {
        total: this.list.length,
        provinces: provinces.size,
        oldest: years.length ? Math.min.apply(null, years) : '—',
        newest: years.length ? Math.max.apply(null, years) : '—'
      }
    }
  },
  onShow() {
    this.loadProvinces()
    this.loadYears()
    this.loadList()
    this.loadVisit()
  },
  methods: {
    async loadProvinces() {
      const { data } = await supabase
        .from('manholes')
        .select('province')
        .eq('status', 'approved')
        .not('province', 'is', null)
      const rows = (data && data.length) ? data : FALLBACK_MANHOLES
      const set = [...new Set(rows.map(r => r.province).filter(Boolean))]
      this.provinces = ['全部省份', ...set]
    },
    async loadList() {
      let q = supabase.from('manholes').select('*').eq('status', 'approved')
      if (this.province && this.province !== '全部省份') {
        q = q.eq('province', this.province)
      }
      if (this.year && this.year !== '全部年份') {
        q = q.eq('install_year', Number(this.year))
      }
      if (this.sort === 'age_desc') {
        q = q.order('install_year', { ascending: true, nullsFirst: false })
      } else if (this.sort === 'age_asc') {
        q = q.order('install_year', { ascending: false })
      } else {
        q = q.order('created_at', { ascending: false })
      }
      const { data } = await q.limit(200)
      const usingFallback = !data || !data.length
      if (usingFallback) {
        console.warn('[list] Supabase 未返回数据，已使用本地兜底数据；请检查网络连接或 request 合法域名')
      }
      let rows = usingFallback ? FALLBACK_MANHOLES.slice() : data
      if (usingFallback) {
        // 审核环境/未配合法域名时，Supabase 返回空；用本地已审核数据兜底，
        // 并按用户已选的省份/年份/排序做同样过滤，保证筛选交互仍然有效。
        if (this.province && this.province !== '全部省份') {
          rows = rows.filter(function (m) { return m.province === this.province }, this)
        }
        if (this.year && this.year !== '全部年份') {
          rows = rows.filter(function (m) { return String(m.install_year) === String(this.year) }, this)
        }
        if (this.sort === 'age_desc') {
          rows.sort(function (a, b) { return (a.install_year || 9999) - (b.install_year || 9999) })
        } else if (this.sort === 'age_asc') {
          rows.sort(function (a, b) { return (b.install_year || 0) - (a.install_year || 0) })
        } else {
          rows.sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')) })
        }
      }
      this.list = rows
      this.medals = computeMedals(this.list, this.currentYear)
      // 批量拉取点赞数
      this.likeCounts = await fetchLikeCounts(this.list.map(i => i.id))
      // 批量拉取跟帖数（仅 H5，小程序纯浏览版不显示跟帖）
      // #ifdef H5
      this.loadCommentCounts()
      // #endif
    },
    async loadCommentCounts() {
      try {
        const { data } = await supabase.from('comments').select('manhole_id').limit(1000)
        const m = {}
        ;(data || []).forEach(c => { if (c.manhole_id != null) m[c.manhole_id] = (m[c.manhole_id] || 0) + 1 })
        this.commentCounts = m
      } catch (e) {}
    },
    medalIcon(item) {
      const md = this.medals[item.id]
      return md ? md.icon : ''
    },
    async loadYears() {
      const { data } = await supabase
        .from('manholes')
        .select('install_year')
        .eq('status', 'approved')
        .not('install_year', 'is', null)
      const rows = (data && data.length) ? data : FALLBACK_MANHOLES
      const set = [...new Set(rows.map(r => r.install_year).filter(Boolean))]
        .sort((a, b) => Number(b) - Number(a))
      this.years = ['全部年份', ...set.map(String)]
    },
    onProvinceChange(e) {
      this.province = this.provinces[e.detail.value]
      this.loadList()
    },
    onYearChange(e) {
      this.year = this.years[e.detail.value]
      this.loadList()
    },
    onSortChange(e) {
      this.sortLabel = this.sortOptions[e.detail.value]
      const map = { '最老优先': 'age_desc', '最新优先': 'age_asc', '点赞最多': 'likes_desc', '最近上传': 'created' }
      this.setSort(map[this.sortLabel], this.sortLabel)
    },
    setSort(s, label) {
      this.sort = s
      this.sortLabel = label
      // 点赞排序只需要本地重排，无需重新请求服务端
      if (s !== 'likes_desc') this.loadList()
    },
    goDetail(item) {
      uni.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
    },
    goMap() {
      uni.navigateTo({ url: '/pages/map/map' })
    },
    goAbout() {
      uni.navigateTo({ url: '/pages/about/about' })
    },
    goFriend(path) {
      // #ifdef H5
      window.open(path, '_blank')
      // #endif
      // 小程序端已移除工具拾遗入口，保留该方法仅为 H5 共用代码兼容。
    },
    onImgError(item) {
      // 本站图片域名未加入 downloadFile 白名单时，回退到已压缩的 Supabase 原图
      if (item.__sbImageUrl && item.image_url !== item.__sbImageUrl) {
        item.image_url = item.__sbImageUrl
        return
      }
      item.image_url = ''
    },
    likedToday(id) {
      return isLikedToday(id)
    },
    async doLike(item) {
      if (isLikedToday(item.id)) {
        return uni.showToast({ title: '今天已赞过，明天再来', icon: 'none' })
      }
      try {
        const c = await likeManhole(item.id)
        this.$set(this.likeCounts, item.id, c)
        markLikedToday(item.id)
        uni.showToast({ title: '点赞成功', icon: 'none' })
      } catch (e) {
        uni.showToast({ title: '点赞失败，请重试', icon: 'none' })
      }
    },
    async loadVisit() {
      const key = 'visit_counted_home_ts'
      const WINDOW = 5 * 60 * 1000 // 同一终端 5 分钟内只计一次
      try {
        const ts = Number(uni.getStorageSync(key) || 0)
        const now = Date.now()
        let data
        if (ts && now - ts < WINDOW) {
          // 5 分钟内已计过，只读不增
          const r = await supabase.rpc('get_visit', { p_page: 'home' })
          if (r.error) console.warn('[visit] get_visit 失败：', r.error.message)
          data = r.data
        } else {
          // 超过窗口，计一次并刷新时间戳
          const r = await supabase.rpc('bump_visit', { p_page: 'home' })
          if (r.error) console.warn('[visit] bump_visit 失败：', r.error.message)
          data = r.data
          if (r.error == null) uni.setStorageSync(key, String(now))
        }
        if (data != null) {
          this.visitCount = Number(data)
          this.visitError = false
        } else {
          this.visitError = true
        }
      } catch (e) {
        console.warn('[visit] 访问量请求异常：', e && e.message)
        this.visitError = true
      }
    }
  }
}
</script>

<style>
.page { padding: 12px 12px 70px; background: #f5f5f5; min-height: 100vh; }
.topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.mapbtn { background: #1989fa; color: #fff; border: none; border-radius: 16px; font-size: 13px; padding: 4px 12px; margin: 0; line-height: 1.8; }
.filter { display: flex; gap: 10px; margin-bottom: 12px; }
.picker { flex: 1; min-width: 0; background: #fff; padding: 10px; border-radius: 8px; text-align: center; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rank-switch { display: flex; align-items: center; gap: 8px; margin: -2px 0 12px; }
.rank-tip { font-size: 12px; color: #64748b; flex: none; }
.rank-chip { flex: 1; min-width: 0; text-align: center; font-size: 13px; padding: 7px 4px; border-radius: 8px; background: #fff; color: #475569; white-space: nowrap; }
.rank-chip.on { background: #1989fa; color: #fff; font-weight: bold; }
/* 小程序核心功能：数据概览 + 搜索 */
.dash { display: flex; gap: 8px; margin-bottom: 10px; }
.dash-item { flex: 1; min-width: 0; background: #fff; border-radius: 10px; padding: 10px 4px; text-align: center; display: flex; flex-direction: column; }
.dash-num { font-size: 16px; font-weight: bold; color: #1989fa; line-height: 1.2; }
.dash-label { font-size: 10px; color: #999; margin-top: 4px; }
/* 微信小程序原生 input 必须给显式 height + line-height，仅用上下 padding 会把占位文字裁切 */
.search-box { position: relative; display: flex; align-items: center; height: 44px; box-sizing: border-box; padding: 0 36px 0 12px; background: #fff; border-radius: 8px; margin-bottom: 10px; }
.search-icon { font-size: 15px; line-height: 44px; margin-right: 6px; flex: none; }
.search-input { flex: 1; min-width: 0; height: 44px; line-height: 44px; padding: 0; background: transparent; font-size: 15px; color: #333; }
.search-placeholder { color: #9ca3af; font-size: 14px; line-height: 44px; }
.search-clear { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); color: #999; font-size: 14px; padding: 0 4px; }
.card { background: #fff; border-radius: 12px; overflow: hidden; margin-bottom: 12px; display: flex; }
.thumb { width: 100px; height: 100px; flex-shrink: 0; }
.thumb-empty { display: flex; align-items: center; justify-content: center; background: #eee; color: #999; font-size: 12px; }
.info { padding: 10px; display: flex; flex-direction: column; justify-content: center; gap: 4px; }
.title { font-size: 15px; font-weight: bold; }
.meta { font-size: 12px; color: #666; }
.meta.inscription { color: #8a5a00; font-weight: bold; }
.age { font-size: 13px; color: #ff6b00; font-weight: bold; }
.like-mini { display: inline-flex; align-items: center; gap: 6px; margin-top: 4px; font-size: 13px; color: #ff6b00; font-weight: bold; }
.like-mini .like-tip { font-size: 11px; color: #999; font-weight: normal; }
.like-mini .on { color: #ff6b00; }
.he-bar { display: flex; align-items: center; gap: 14px; margin-top: 4px; flex-wrap: wrap; }
.he-comments { font-size: 12px; color: #64748b; }
.he-detail { font-size: 12px; color: #2b7cf6; font-weight: bold; }
/* 电脑端两列，移动端保持一列 */
@media (min-width: 768px) {
  .page > .list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .page > .list .card { margin-bottom: 0; }
}
.empty { text-align: center; color: #999; margin-top: 60px; }
.visit { text-align: center; color: #999; font-size: 12px; margin-top: 16px; }
.about { margin-top: 24px; padding: 12px; text-align: center; font-size: 13px; color: #888; }

/* 工具拾遗入口：小程序端 13 个不分类，H5 端保留四组（线上由 friend-links.js 增强） */
.friend-section { margin-top: 12px; }
.friend-heading { font-size: 12px; color: #94a3b8; margin: 0 2px 8px; }
.friend-group { margin: 0 0 16px; }
.friend-group:last-child { margin-bottom: 0; }
.friend-group-title { display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: #94a3b8; margin: 0 2px 8px; line-height: 1.3; }
.friend-group-ico { font-size: 13px; line-height: 1; flex: none; }
.friend-group-count { margin-left: auto; font-size: 10px; font-weight: 400; color: #cbd5e1; }
.friend-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.friend-link {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  padding: 12px 5px;
  background: #fff;
  border-radius: 12px;
  cursor: pointer;
  text-align: center;
}
.friend-icon { font-size: 24px; line-height: 1; }
.friend-title { font-size: 12px; font-weight: bold; color: #333; line-height: 1.3; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.friend-sub { font-size: 10px; color: #999; line-height: 1.3; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 桌面端卡片被拉宽后文字显小，单独放大；移动端保持上面的原始字号 */
@media (min-width: 768px) {
  .friend-heading { font-size: 14px; }
  .friend-group-title { font-size: 14px; }
  .friend-group-ico { font-size: 15px; }
  .friend-group-count { font-size: 11px; }
  .friend-icon { font-size: 30px; }
  .friend-title { font-size: 15px; }
  .friend-sub { font-size: 12px; }
}

</style>
