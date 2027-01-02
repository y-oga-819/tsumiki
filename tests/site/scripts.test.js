// public/ のファイルは、Vitestのテストからは見えないので、本番と同じ wrangler.jsonc で全体を動かす
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createTestHarness } from 'wrangler'

const site = createTestHarness({
  workers: [
    {
      configPath: 'wrangler.jsonc',
      secrets: { GITHUB_CLIENT_ID: 'テストのID', GITHUB_CLIENT_SECRET: 'テストの鍵' },
    },
  ],
})

before(() => site.listen())
after(() => site.close())

for (const script of ['/check-body.js', '/load-more.js', '/another-article.js']) {
  void test(`画面で動かす ${script} は、ブラウザが動かせる種類で返る`, async () => {
    // Act
    const response = await site.fetch(script)

    // Assert
    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-type'), /^text\/javascript/)
  })
}
