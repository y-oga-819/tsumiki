import { chromium } from 'playwright'
import { newDigestId } from '../src/domain/digest-id'
import { newImageId } from '../src/domain/image-id'
import { addDigest } from '../src/server/digests'
import { saveImage } from '../src/server/images'
import { scene } from './shoot.mjs'

// 作り物の絵を、ブラウザで描いて画像にする
const draw = async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 540, height: 620 }, deviceScaleFactor: 2 })
  await page.setContent(`<body style="margin:0;padding:28px;background:#fbf7ee;font:22px/1.6 'Noto Sans CJK JP';color:#2b2b2b">
    <p style="margin:0;font-size:17px;color:#8a6d2f">作り物の絵</p>
    <h1 style="font-size:30px;margin:4px 0 20px">道に迷わない3つの目印</h1>
    ${[['橋', '川を渡ったかが、あとから分かる'], ['大きな木', '遠くからでも見つけられる'], ['時計台', '向きと時間が、一度に分かる']]
      .map(([name, why], index) => `<div style="display:flex;gap:16px;align-items:center;background:#fff;border:2px solid #e3d9c0;border-radius:14px;padding:14px 18px;margin-bottom:14px"><b style="background:#2f6f5e;color:#fff;border-radius:50%;width:44px;height:44px;display:grid;place-items:center">${index + 1}</b><div><b>${name}</b><br><span style="font-size:19px">${why}</span></div></div>`)
      .join('')}
  </body>`)
  const png = await page.screenshot()
  await browser.close()
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength)
}

const png = await draw()
const imageId = newImageId()
const digestId = newDigestId()

const prepare = (env) =>
  saveImage(env.IMAGES, imageId, 'image/png', png).then(() =>
    addDigest(env.DB, {
      id: digestId,
      title: '紙の地図で、道に迷わない歩き方',
      genre: '学習',
      summary: '作り物のまとめです。知らない町を歩く前に見返す。',
      body: `## 目印の選び方\n\n遠くから見えるものを、3つだけ選ぶ。\n\n![道に迷わない3つの目印](/images/${imageId})\n\n10分ごとに地図を見ると、間違えても戻る道が短く済む。`,
      claudePage: null,
      createdAt: '2027-01-01T03:00:00.000Z',
      updatedAt: '2027-01-01T03:00:00.000Z',
    }),
  )

await scene(prepare, async ({ page, logIn, open, show }) => {
  await logIn()
  await open(`/digests/${digestId}`)
  await page.getByText('目印の選び方').waitFor()
  await page.waitForTimeout(1000)
  await show('1_画像があるまとめ')
})
