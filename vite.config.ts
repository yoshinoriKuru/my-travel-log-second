import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['maplibre-gl']    // 最適化の対象から外す
  },
  server: {
    host: true, // 毎回 --host を付けなくても外部からアクセス可能にする設定
    port: 5173,
    watch: {
      usePolling: true, // 💡 WindowsとDocker間のファイル変更通知を確実にする設定
      interval: 100,    // 0.1秒ごとにファイルの変更をチェックする
    }
  }
})

