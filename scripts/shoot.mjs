// 画面の写真を撮る部品。使い方は docs/screenshots.md
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { createTestHarness } from 'wrangler'
import { ownerCookie } from '../src/server/owner'

const dir = process.env.SHOTS_DIR
mkdirSync(dir, { recursive: true })

// 本番と同じ設定のサーバーを、空のデータベースで動かす。鍵は作り物
const startServer = () =>
  createTestHarness({
    workers: [
      {
        configPath: 'wrangler.jsonc',
        secrets: { GITHUB_CLIENT_ID: '写真用のID', GITHUB_CLIENT_SECRET: '写真用の鍵' },
      },
    ],
  })

// 1つの場面を撮る。撮れなくても、次の場面へ進む
export const scene = async (prepare, run) => {
  const server = startServer()
  const browser = await chromium.launch()
  try {
    const site = (await server.listen()).url
    await server.getWorker().applyD1Migrations('DB')
    const env = await server.getWorker().getEnv()
    await prepare(env)
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      locale: 'ja-JP',
      timezoneId: 'Asia/Tokyo',
    })
    page.setDefaultTimeout(10_000)
    await run({
      page,
      open: (path) => page.goto(new URL(path, site).href),
      // 本人がGitHubでログインしたあとと同じ状態にする
      logIn: async () => {
        const [name, value] = (await ownerCookie(env, new Date())).split(/[=;]/)
        await page.context().addCookies([{ name, value, url: site.href, secure: true }])
      },
      show: (name) => page.screenshot({ path: `${dir}/${name}.png` }),
    })
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  } finally {
    await browser.close()
    await server.close()
  }
}
