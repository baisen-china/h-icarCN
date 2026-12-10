<template>
  <view class="page">
    <!-- 身份条 + 地图入口 -->
    <view class="topbar">
      <button class="mapbtn" @click="goMap">🗺️ 地图</button>
      <IdentityBar @change="onNameChange" />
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
          <text class="meta">上传者：{{ item.display_name || '匿名' }}</text>
          <text class="age" v-if="item.install_year">年龄：{{ currentYear - item.install_year }} 年</text>
          <view class="like-mini" @click.stop="doLike(item)">
            <text :class="{ on: likedToday(item.id) }">👍 {{ likeCounts[item.id] || 0 }}</text>
            <text class="like-tip">{{ likedToday(item.id) ? '今日已赞' : '点赞' }}</text>
          </view>
          <view class="he-bar">
            <text class="he-comments">💬 跟帖 {{ commentCounts[item.id] || 0 }}</text>
            <text class="he-detail" @click.stop="goDetail(item)">查看详情 →</text>
          </view>
        </view>
      </view>
    </view>
    <view class="empty" v-else>暂无数据，去上传第一个井盖吧～</view>

    <view class="visit">🌐 累计访问 {{ visitCount }} 次</view>

    <!-- #ifdef H5 -->
    <view class="friend-section">
      <view class="friend-heading">🔗 工具拾遗</view>
      <view class="friend-grid">
        <view class="friend-link" @click="goFriend('/earth/')">
          <text class="friend-icon">🌍</text>
          <text class="friend-title">3D 世界地球仪</text>
          <text class="friend-sub">旋转地球 · 各国首都</text>
        </view>
        <view class="friend-link" @click="goFriend('/plates/')">
          <text class="friend-icon">🚗</text>
          <text class="friend-title">车牌号查询</text>
          <text class="friend-sub">31 省 · 420 条代号</text>
        </view>
        <view class="friend-link" @click="goFriend('/game/')">
          <text class="friend-icon">🎮</text>
          <text class="friend-title">码头枪战</text>
          <text class="friend-sub">网页小游戏</text>
        </view>
        <view class="friend-link" @click="goFriend('/calendar/')">
          <text class="friend-icon">📅</text>
          <text class="friend-title">中华万年历</text>
          <text class="friend-sub">农历节气 · 黄历</text>
        </view>
        <view class="friend-link" @click="goFriend('/solar/')">
          <text class="friend-icon">🌾</text>
          <text class="friend-title">二十四节气</text>
          <text class="friend-sub">节气图鉴 · 按季划分</text>
        </view>
        <view class="friend-link" @click="goFriend('/jxc/')">
          <text class="friend-icon">📦</text>
          <text class="friend-title">进销存系统</text>
          <text class="friend-sub">本地部署 · 免费下载</text>
        </view>
        <view class="friend-link" @click="goFriend('/leidian/')">
          <text class="friend-icon">⚡</text>
          <text class="friend-title">雷霆空战</text>
          <text class="friend-sub">雷电3 · 网页小游戏</text>
        </view>
        <view class="friend-link" @click="goFriend('/tangshi/')">
          <text class="friend-icon">📖</text>
          <text class="friend-title">随时随地背唐诗</text>
          <text class="friend-sub">唐诗背诵 · 离线可用</text>
        </view>
        <view class="friend-link" @click="goFriend('/math/')">
          <text class="friend-icon">🧮</text>
          <text class="friend-title">幼儿加减法练习</text>
          <text class="friend-sub">口算启蒙 · 小朋友专用</text>
        </view>
      </view>
    </view>
    <!-- #endif -->

    <view class="sale-row">
      <view class="reward-mini" @click="openReward">
        <text class="reward-mini-icon">☕</text>
        <text class="reward-mini-text">打赏</text>
      </view>
    </view>

    <!-- 打赏弹窗 -->
    <view class="reward-mask" v-if="rewardVisible" @click="closeReward">
      <view class="reward-sheet" @click.stop>
        <text class="reward-title">请作者喝杯咖啡 ☕</text>
        <!-- 桌面：保持原样，二维码内嵌在构建包里 -->
        <image v-if="!isMobile" class="reward-qr" :src="rewardQrCode" mode="aspectFit" />
        <!-- 移动端：直接加载真实图片并用原生 img，微信内可长按识别直达付款页 -->
        <view v-else class="reward-qr-mobile" v-html="qrImgHtml"></view>
        <text class="reward-tip">{{ rewardTip }}</text>
        <view class="reward-close" @click="closeReward">关闭</view>
      </view>
    </view>
  </view>
</template>

<script>
import { supabase } from '@/utils/supabase.js'
import IdentityBar from '@/components/IdentityBar/IdentityBar.vue'
import { computeMedals } from '@/utils/medal.js'
import { isLikedToday, markLikedToday, likeManhole, fetchLikeCounts } from '@/utils/like.js'
import rewardQrCode from '@/utils/reward-qr.js'

// 环境判定：桌面保持内嵌二维码原样；移动端改用真实图片（微信长按识别只认“真实 img + http(s) 图片地址”，
// base64 内嵌图在很多机型上无法被识别）
const UA = (typeof navigator !== 'undefined' && navigator.userAgent) || ''
const IS_WEIXIN = /MicroMessenger/i.test(UA)
const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(UA) ||
  (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && /Macintosh/i.test(UA))

// 用 v-html 输出原生 <img>，避免 uni-app 模板编译器改写标签；样式内联以穿透 scoped CSS
const QR_IMG_HTML = '<img src="/static/reward-code.jpg" alt="微信收款码" ' +
  'style="display:block;width:220px;height:220px;max-width:100%;border:0;' +
  '-webkit-touch-callout:default;user-select:auto;pointer-events:auto" />'

export default {
  components: { IdentityBar },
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
      rewardVisible: false,
      rewardQrCode: rewardQrCode,
      isMobile: IS_MOBILE,
      isWeixin: IS_WEIXIN,
      qrImgHtml: QR_IMG_HTML
    }
  },
  computed: {
    rewardTip() {
      // 桌面维持原文案不变
      if (!this.isMobile) return '长按或截图识别二维码打赏'
      return this.isWeixin
        ? '长按二维码 → 识别图中二维码 → 即可付款'
        : '截图保存二维码，用微信「扫一扫 → 相册」识别'
    }
  },
  onShow() {
    this.loadProvinces()
    this.loadYears()
    this.loadList()
    this.loadVisit()
  },
  methods: {
    onNameChange() {},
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
      // 批量拉取跟帖数
      this.loadCommentCounts()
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
    // #ifdef H5
    goFriend(path) {
      window.open(path, '_blank')
    },
    // #endif
    goUpload() {
      uni.switchTab({ url: '/pages/upload/upload' })
    },
    onImgError(item) {
      item.image_url = ''
    },
    openReward() {
      this.rewardVisible = true
    },
    closeReward() {
      this.rewardVisible = false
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
  .friend-icon { font-size: 30px; }
  .friend-title { font-size: 15px; }
  .friend-sub { font-size: 12px; }
}

.sale-row { display: flex; align-items: center; margin-top: 6px; padding-left: 4px; }
.sale { flex: 1; color: #bbb; font-size: 11px; }

/* 打赏入口（与域名文案并排，靠右，低调样式） */
.reward-mini {
  flex-shrink: 0;
  margin-left: 10px;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 3px 9px;
  border-radius: 11px;
  border: 1px solid #ffc59b;
  background: #fff7f0;
}
.reward-mini-icon { font-size: 13px; }
.reward-mini-text { color: #ff8a3d; font-size: 12px; }

/* 打赏弹窗 */
.reward-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}
.reward-sheet {
  background: #fff;
  border-radius: 16px;
  padding: 24px;
  width: 78%;
  max-width: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.reward-title { font-size: 16px; font-weight: bold; color: #333; }
.reward-qr { width: 200px; height: 200px; }
/* 移动端原生 img 容器：不加滤镜/遮罩，保证微信能识别到二维码 */
.reward-qr-mobile { line-height: 0; -webkit-touch-callout: default; }
.reward-tip { font-size: 12px; color: #999; }
.reward-close {
  margin-top: 8px;
  background: #1989fa;
  color: #fff;
  font-size: 14px;
  border-radius: 16px;
  padding: 8px 28px;
}
</style>
