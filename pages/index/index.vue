<template>
  <view class="page">
    <!-- 身份条 + 地图入口（昵称条仅 H5，小程序为纯浏览版） -->
    <view class="topbar">
      <button class="mapbtn" @click="goMap">🗺️ 地图</button>
      <!-- #ifdef H5 -->
      <IdentityBar @change="onNameChange" />
      <!-- #endif -->
    </view>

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

    <!-- 列表 -->
    <view class="list" v-if="list.length">
      <view class="card" v-for="item in list" :key="item.id" @click="goDetail(item)">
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

    <view class="visit">🌐 累计访问 {{ visitCount }} 次</view>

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

  </view>
</template>

<script>
import { supabase } from '@/utils/supabase.js'
// #ifdef H5
import IdentityBar from '@/components/IdentityBar/IdentityBar.vue'
// #endif
import { computeMedals } from '@/utils/medal.js'
import { isLikedToday, markLikedToday, likeManhole, fetchLikeCounts } from '@/utils/like.js'
import { findToolByPath, TOOLS, TOOL_GROUPS } from '@/utils/tools.js'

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
      sortOptions: ['最老优先', '最新优先', '最近上传'],
      sortLabel: '最近上传',
      currentYear: new Date().getFullYear(),
      visitCount: 0,
      likeCounts: {},
      commentCounts: {},
      tools: TOOLS,
      toolGroups: TOOL_GROUPS.map(function (g) {
        return {
          key: g.key,
          icon: g.icon,
          title: g.title,
          tools: TOOLS.filter(function (t) { return t.group === g.key })
        }
      }).filter(function (g) { return g.tools.length > 0 })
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
      if (data) {
        const set = [...new Set(data.map(r => r.province).filter(Boolean))]
        this.provinces = ['全部省份', ...set]
      }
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
      this.list = data || []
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
      if (data) {
        const set = [...new Set(data.map(r => r.install_year).filter(Boolean))]
          .sort((a, b) => Number(b) - Number(a))
        this.years = ['全部年份', ...set.map(String)]
      }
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
      const map = { '最老优先': 'age_desc', '最新优先': 'age_asc', '最近上传': 'created' }
      this.sort = map[this.sortLabel]
      this.loadList()
    },
    goDetail(item) {
      uni.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
    },
    goMap() {
      uni.navigateTo({ url: '/pages/map/map' })
    },
    goFriend(path) {
      // #ifdef H5
      window.open(path, '_blank')
      // #endif
      // #ifdef MP-WEIXIN
      // 个人主体小程序无法配置「业务域名」，web-view 加载 h-icar.cn 在真机上会被拦截，
      // 因此统一走「工具引导页」：二维码（长按识别）+ 复制链接。
      // 已从 pages.json 移除 pages/webview/webview，避免审核时被构造路径打开白屏页。
      const tool = findToolByPath(path)
      uni.navigateTo({
        url: '/pages/tool/tool?key=' + encodeURIComponent(tool ? tool.key : '') +
              '&path=' + encodeURIComponent(path)
      })
      // #endif
    },
    onImgError(item) {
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
          data = r.data
        } else {
          // 超过窗口，计一次并刷新时间戳
          const r = await supabase.rpc('bump_visit', { p_page: 'home' })
          data = r.data
          if (r.error == null) uni.setStorageSync(key, String(now))
        }
        if (data != null) this.visitCount = Number(data)
      } catch (e) {
        // 表/RPC 未建好时静默失败，不影响主页其余功能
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
.picker { flex: 1; background: #fff; padding: 10px; border-radius: 8px; text-align: center; font-size: 14px; }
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

/* 工具拾遗入口（仅 H5 显示）：每行三个，竖排卡片 */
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
