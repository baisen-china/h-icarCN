import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import path from 'node:path'

// 本项目为 HBuilderX 风格：源码、pages.json、manifest.json 都在项目根目录，
// 而 uni-app CLI 默认按 src/ 目录解析。这里显式指定输入目录与 @ 别名，
// 使 `uni build -p mp-weixin` 可直接编译，同时不影响原有 H5 发行流程。
const root = process.cwd()
process.env.UNI_INPUT_DIR = process.env.UNI_INPUT_DIR || root

export default defineConfig({
  plugins: [uni()],
  resolve: {
    alias: {
      '@': root
    }
  }
})
