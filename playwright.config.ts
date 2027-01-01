import { defineConfig, devices } from '@playwright/test'

// ブラウザを動かして、画面のスクリプトを確かめるテストの設定
export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  // 画面の大きさなどをiPhoneに合わせる。ブラウザは、Safariと同じ土台のWebKitになる
  use: {
    ...devices['iPhone Air'],
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    // テストのサーバーの証明書は、その場で作ったものなので、確かめない
    ignoreHTTPSErrors: true,
  },
})
