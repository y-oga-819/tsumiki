import { type Page, test } from '@playwright/test'
import { createTestHarness, experimental_readRawConfig } from 'wrangler'
import { ownerCookie } from '../../src/server/owner'

type Site = {
  env: () => Promise<Cloudflare.Env>
  // ログインしたあとと同じ状態で開く。例: open(page, '/tasks')
  open: (page: Page, path: string) => Promise<void>
}

// 本番と同じ設定のサーバーを、空のデータベースで動かす。テストのファイルごとに、1度だけ呼ぶ
// httpsにするのは、ログインのcookieが、httpsのときだけ送られるものだから
export const startSite = (): Site => {
  const site = createTestHarness({
    workers: [
      {
        config: {
          ...experimental_readRawConfig({ config: 'wrangler.jsonc' }).rawConfig,
          dev: { local_protocol: 'https' },
        },
        secrets: { GITHUB_CLIENT_ID: 'テストのID', GITHUB_CLIENT_SECRET: 'テストの鍵' },
      },
    ],
  })
  const server = site.getWorker<Cloudflare.Env>()

  test.beforeAll(async () => {
    await site.listen()
    await server.applyD1Migrations('DB')
  })
  test.afterAll(() => site.close())

  return {
    env: () => server.getEnv(),
    open: async (page, path) => {
      const url = (await site.listen()).url
      // 「__Host-owner=値; Path=/; …」の、値の所だけを取り出す
      const session = (await ownerCookie(await server.getEnv(), new Date())).replace(
        /^.*?=|;.*$/g,
        '',
      )
      await page.context().addCookies([{ name: '__Host-owner', value: session, url: url.href }])
      await page.goto(new URL(path, url).href)
    },
  }
}
