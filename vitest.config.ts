import { cloudflareTest } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// Cloudflareと同じ仕組みの中でテストを動かす。設定は wrangler.jsonc をそのまま使う
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: { GITHUB_CLIENT_ID: 'テストのID', GITHUB_CLIENT_SECRET: 'テストの鍵' },
      },
    }),
  ],
})
