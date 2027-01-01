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

void test('本文のチェック欄を動かすスクリプトは、ブラウザが動かせる種類で返る', async () => {
  // Act
  const response = await site.fetch('/check-body.js')

  // Assert
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^text\/javascript/)
})
