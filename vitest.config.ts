import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

// Cloudflareと同じ仕組みの中でテストを動かす。設定は wrangler.jsonc をそのまま使う
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          GITHUB_CLIENT_ID: 'テストのID',
          GITHUB_CLIENT_SECRET: 'テストの鍵',
          MIGRATIONS: await readD1Migrations('migrations'),
        },
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], setupFiles: './tests/server/database.ts' },
})
