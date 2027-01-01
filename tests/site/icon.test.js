// Vitestのテストは、サーバーだけを動かし、public/ のファイルを返さない。
// ここでは、本番と同じ wrangler.jsonc で全体を動かす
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

// cookieを付けないので、ログインしていない人の呼び出しになる
const open = (path) => site.fetch(path, { redirect: 'manual' })

// node:test の test は Promise を返すが、終わりはテストを動かす側が待つ
void test('ページに書いたアイコンは、ログインしていなくても、画像で返る', async () => {
  // Arrange
  // ログインの途中で断るページは、ログインしていなくても開ける。外側は、どのページも同じ
  const page = await open('/callback').then((response) => response.text())
  const icons = [...page.matchAll(/<link rel="([^"]+)" href="([^"]+)">/g)]

  // Act
  const answers = await Promise.all(
    icons.map(([, rel, href]) =>
      open(href).then((response) => [rel, response.status, response.headers.get('content-type')]),
    ),
  )

  // Assert
  assert.deepEqual(answers, [
    ['apple-touch-icon', 200, 'image/png'],
    ['icon', 200, 'image/png'],
  ])
})

for (const path of ['/', '/journal', '/images/作り物']) {
  void test(`アイコンの置き場があっても、${path} は、GitHubのログインへ送る`, async () => {
    // Act
    const response = await open(path)

    // Assert
    assert.equal(response.status, 302)
    assert.match(
      response.headers.get('location'),
      /^https:\/\/github\.com\/login\/oauth\/authorize\?/,
    )
  })
}
