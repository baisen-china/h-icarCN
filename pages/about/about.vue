<template>
  <view class="page">
    <view class="hero">
      <text class="logo">🕳️</text>
      <text class="name">沉默的井盖</text>
      <text class="desc">随手拍一拍，看看你家井盖几岁了</text>
    </view>

    <view class="card">
      <view class="row" @click="copyEmail">
        <text class="row-label">联系邮箱</text>
        <text class="row-val">{{ copied ? '已复制 ✓' : email }}</text>
      </view>
      <view class="row" @click="openSupport">
        <text class="row-label">技术支持</text>
        <text class="row-val link">https://h-icar.cn/</text>
      </view>
    </view>

    <view class="tip" v-if="copied">邮箱已复制，粘贴到邮件应用即可</view>
    <view class="tip" v-else-if="supported">点击下方「技术支持」可直接打开网页</view>
    <view class="tip" v-else>请复制上方网址，粘贴到浏览器中打开技术支持页面</view>

    <view class="copyright">© 沉默的井盖 2026</view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      email: '24028@qq.com',
      supported: false,
      copied: false
    }
  },
  created() {
    // #ifdef MP-WEIXIN
    this.supported = true
    // #endif
    // #ifdef H5
    this.supported = true
    // #endif
  },
  methods: {
    async copyEmail() {
      try {
        await uni.setClipboardData({ data: this.email })
        this.copied = true
        setTimeout(() => { this.copied = false }, 2000)
      } catch (e) {
        uni.showToast({ title: '复制失败，请手动记录', icon: 'none' })
      }
    },
    openSupport() {
      const url = 'https://h-icar.cn/'
      // #ifdef MP-WEIXIN
      // 微信小程序无法在应用内直接打开任意外链，复制网址提示用户去浏览器打开
      this.fallbackCopy(url)
      // #endif
      // #ifdef H5
      window.open(url, '_blank')
      // #endif
    },
    fallbackCopy(url) {
      uni.setClipboardData({
        data: url,
        success: () => {
          uni.showModal({
            title: '已复制网址',
            content: '请在浏览器中粘贴打开：' + url,
            showCancel: false
          })
        }
      })
    }
  }
}
</script>

<style>
.page {
  padding: 20px 16px 32px;
  background: #f5f5f5;
  min-height: 100vh;
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 24px 0;
}
.logo { font-size: 56px; }
.name { font-size: 20px; font-weight: bold; margin-top: 8px; }
.desc { font-size: 13px; color: #888; margin-top: 6px; }

.card {
  background: #fff;
  border-radius: 12px;
  padding: 4px 14px;
  margin-top: 12px;
}
.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid #f0f0f0;
}
.row:last-child { border-bottom: none; }
.row-label { font-size: 14px; color: #666; }
.row-val { font-size: 14px; font-weight: 600; }
.link { color: #1989fa; }

.tip {
  margin-top: 12px;
  font-size: 12px;
  color: #999;
  text-align: center;
}
.copyright {
  margin-top: 48px;
  text-align: center;
  font-size: 11px;
  color: #bbb;
}
</style>
