<template>
  <view class="page">
    <!-- 顶部：工具标识 -->
    <view class="hero">
      <text class="hero-icon">{{ tool.icon }}</text>
      <text class="hero-title">{{ tool.title }}</text>
      <text class="hero-sub">{{ tool.sub }}</text>
    </view>

    <!-- 提示条：说明为什么不是直接内嵌 -->
    <view class="notice">
      <text class="notice-icon">💡</text>
      <text class="notice-text">个人主体小程序暂不支持内嵌网页，扫码或复制下方链接即可在微信中打开完整版</text>
    </view>

    <!-- 二维码：全站唯一一张，指向首页，进去后可从「工具拾遗」选全部工具 -->
    <view class="qr-card">
      <image class="qr-img" :src="qrUrl" mode="aspectFit" show-menu-by-longpress @error="onQrError" />
      <text class="qr-tip">{{ qrError ? '二维码加载失败，请使用下方链接' : '长按二维码 · 识别后在微信中打开' }}</text>
      <text class="qr-sub">进入后下滑到首页底部「工具拾遗」，10 个工具都在那里</text>
    </view>

    <!-- 链接 + 操作 -->
    <view class="link-card">
      <text class="link-label">工具总入口</text>
      <text class="link-url" selectable>{{ url }}</text>
      <text class="link-direct" selectable>直达「{{ tool.title }}」：{{ directUrl }}</text>

      <view class="btn-row">
        <button class="btn btn-primary" @click="copyLink">复制链接</button>
        <button class="btn btn-ghost" @click="copyDirect">复制本工具</button>
        <button class="btn btn-ghost" @click="showHelp">怎么打开？</button>
      </view>
    </view>

    <!-- 使用说明 -->
    <view class="help-card" v-if="showHelpBox">
      <text class="help-title">📖 三种打开方式</text>
      <view class="help-item">
        <text class="help-no">1</text>
        <text class="help-txt">长按上方二维码 → 识别图中二维码 → 在微信中打开（推荐，功能最全）</text>
      </view>
      <view class="help-item">
        <text class="help-no">2</text>
        <text class="help-txt">点「复制链接」→ 粘贴到微信聊天或浏览器地址栏打开，首页底部即是全部工具</text>
      </view>
      <view class="help-item">
        <text class="help-no">3</text>
        <text class="help-txt">点「复制本工具」→ 直接打开「{{ tool.title }}」这一页</text>
      </view>
    </view>
  </view>
</template>

<script>
import { findTool, toolUrl, toolDirectUrl, toolQrUrl, QR_HUB_KEY, SITE_ORIGIN } from '@/utils/tools.js'
import QR_LOCAL from '@/utils/qr-local.js'

export default {
  data() {
    return {
      tool: { key: '', path: '/', icon: '🔧', title: '工具', sub: '' },
      url: SITE_ORIGIN + '/',
      directUrl: SITE_ORIGIN,
      qrUrl: '',
      qrLocal: '',
      qrError: false,
      showHelpBox: false
    }
  },
  onLoad(options) {
    let key = options.key || ''
    let path = options.path || ''
    try { key = decodeURIComponent(key) } catch (e) {}
    try { path = decodeURIComponent(path) } catch (e) {}

    const tool = findTool(key, path)
    if (tool) {
      this.tool = tool
      this.url = toolUrl(tool)
      this.directUrl = toolDirectUrl(tool)
      this.qrUrl = toolQrUrl(tool)
      this.qrLocal = QR_LOCAL[QR_HUB_KEY] || ''
      uni.setNavigationBarTitle({ title: tool.title })
    }
  },
  methods: {
    copyLink() {
      uni.setClipboardData({
        data: this.url,
        success: () => {
          uni.showToast({ title: '链接已复制', icon: 'success' })
        },
        fail: () => {
          uni.showToast({ title: '复制失败，请长按上方链接手动复制', icon: 'none' })
        }
      })
    },
    copyDirect() {
      uni.setClipboardData({
        data: this.directUrl,
        success: () => {
          uni.showToast({ title: '已复制本工具链接', icon: 'success' })
        },
        fail: () => {
          uni.showToast({ title: '复制失败，请长按上方链接手动复制', icon: 'none' })
        }
      })
    },
    showHelp() {
      this.showHelpBox = !this.showHelpBox
    },
    onQrError() {
      // 线上图片加载失败（多为未配 downloadFile 合法域名），回退到随包发布的本地图
      if (this.qrLocal && this.qrUrl !== this.qrLocal) {
        this.qrUrl = this.qrLocal
        this.qrError = false
      } else {
        this.qrError = true
      }
    }
  }
}
</script>

<style>
.page {
  min-height: 100vh;
  background: #f7f8fa;
  padding: 20px 16px 40px;
  box-sizing: border-box;
}

/* 顶部 */
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 0 18px;
}
.hero-icon { font-size: 46px; line-height: 1.1; }
.hero-title { font-size: 19px; font-weight: bold; color: #333; margin-top: 8px; }
.hero-sub { font-size: 13px; color: #999; margin-top: 4px; }

/* 提示条 */
.notice {
  display: flex;
  align-items: flex-start;
  background: #fff8e6;
  border: 1px solid #ffe1a8;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 16px;
}
.notice-icon { font-size: 15px; margin-right: 6px; line-height: 1.5; }
.notice-text { flex: 1; font-size: 12.5px; color: #8a6d3b; line-height: 1.6; }

/* 二维码卡 */
.qr-card {
  background: #fff;
  border-radius: 14px;
  padding: 22px 16px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.qr-img {
  width: 210px;
  height: 210px;
  background: #fff;
  border-radius: 8px;
}
.qr-tip { font-size: 12.5px; color: #999; margin-top: 14px; }
.qr-sub { font-size: 11.5px; color: #b0b4bb; margin-top: 6px; text-align: center; line-height: 1.5; }

/* 链接卡 */
.link-card {
  background: #fff;
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.link-label { font-size: 12px; color: #999; display: block; }
.link-url {
  display: block;
  font-size: 14px;
  color: #1989fa;
  margin-top: 6px;
  word-break: break-all;
  line-height: 1.5;
}
.link-direct {
  display: block;
  font-size: 12px;
  color: #8a8f99;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid #f0f2f5;
  word-break: break-all;
  line-height: 1.5;
}
.btn-row { display: flex; flex-wrap: nowrap; margin-top: 16px; }
.btn {
  flex: 1;
  min-width: 0;
  height: 40px;
  line-height: 40px;
  font-size: 13px;
  border-radius: 20px;
  margin: 0 6px 0 0;
  padding: 0;
  border: none;
}
.btn:last-child { margin-right: 0; }
.btn::after { border: none; }
.btn-primary { background: #1989fa; color: #fff; }
.btn-ghost { background: #f0f2f5; color: #555; }

/* 帮助卡 */
.help-card {
  background: #fff;
  border-radius: 14px;
  padding: 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.help-title { font-size: 14px; font-weight: bold; color: #333; display: block; margin-bottom: 12px; }
.help-item { display: flex; align-items: flex-start; margin-bottom: 10px; }
.help-no {
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 50%;
  background: #1989fa;
  color: #fff;
  font-size: 12px;
  margin-right: 8px;
  flex-shrink: 0;
}
.help-txt { flex: 1; font-size: 13px; color: #666; line-height: 1.6; }
</style>
