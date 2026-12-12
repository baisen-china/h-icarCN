<template>
  <view class="webview-wrap">
    <web-view :src="url"></web-view>
  </view>
</template>

<script>
export default {
  data() {
    return { url: '' }
  },
  onLoad(options) {
    // path 为站点内相对路径（如 /earth/），拼接线上域名
    // 微信对 navigateTo 的 query 有时已解码、有时未解码（%2Fearth%2F），
    // 这里统一再解码一次，避免误判后 fallback 到首页导致"点不开"。
    let p = options.path || options.url || ''
    try { p = decodeURIComponent(p) } catch (e) {}
    if (/^https?:\/\//i.test(p)) {
      this.url = p
    } else if (p) {
      this.url = 'https://h-icar.cn/' + p.replace(/^\/+/, '')
    } else {
      this.url = 'https://h-icar.cn/'
    }
    if (this.url) {
      uni.setNavigationBarTitle({ title: options.title || '工具' })
    }
  }
}
</script>

<style>
.webview-wrap { width: 100%; height: 100vh; }
</style>
