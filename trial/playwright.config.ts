import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: '.',
  reporter: 'list',
  use: { ...devices['iPhone Air'], locale: 'ja-JP' },
  projects: [
    { name: 'webkit', use: { browserName: 'webkit' } },
    // 本物に近い指の動き(touch-action も効く)は、Chromiumでだけ作れる
    { name: 'chromium', use: { browserName: 'chromium' }, grep: /@touch/ },
  ],
})
