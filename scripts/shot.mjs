import { scene } from './shoot.mjs'

// 本物のiPhoneは撮れないので、ホーム画面を似た形で作る。アイコンは、ページに書かれたURLから、ログインなしで読む
const tile = (icon, size) =>
  icon
    ? `<img src="${icon}" style="width:${size}px;height:${size}px;border-radius:${size * 0.225}px;display:block">`
    : `<div style="width:${size}px;height:${size}px;border-radius:${size * 0.225}px;background:#f2f2f4;color:#55555a;font:600 ${size * 0.55}px/${size}px system-ui;text-align:center">T</div>`

const others = (count) =>
  `<div style="width:60px;height:60px;border-radius:13.5px;background:#ffffff40"></div>`.repeat(
    count,
  )

const homeScreen = (icon) => `<!doctype html><html lang="ja"><meta charset="utf-8">
<body style="margin:0;height:844px;background:linear-gradient(160deg,#4f7fa8,#8fb4c4 55%,#d9c9b0);color:#fff;font:12px system-ui;text-align:center">
<div style="padding:72px 27px 0;display:grid;grid-template-columns:repeat(4,60px);justify-content:space-between;row-gap:42px">
${others(5)}
<div style="position:relative">${tile(icon, 60)}<div style="position:absolute;top:66px;left:-10px;right:-10px">tsumiki</div></div>
${others(2)}
</div>
<div style="margin:90px auto 0;width:180px">${tile(icon, 180)}</div>
<p style="font-size:14px">3倍に拡大</p>
<p style="position:absolute;bottom:20px;left:0;right:0;font-size:12px">ホーム画面の再現(本物のiPhoneの画面ではありません)</p>`

await scene(
  async () => {},
  async ({ page, logIn, open, show }) => {
    await logIn()
    await open('/')
    await page.getByText('あとで読む').first().waitFor()
    // 書かれていなければ、今のiPhoneと同じように頭文字を出す
    const icon = await page
      .locator('link[rel="apple-touch-icon"]')
      .evaluateAll((links) => links[0]?.href ?? null)
    // ブラウザの外からcookieなしで読むので、ログインしていない人と同じになる
    const answer = icon && (await fetch(icon, { redirect: 'manual' }))
    const picture =
      answer &&
      `data:${answer.headers.get('content-type')};base64,${Buffer.from(await answer.arrayBuffer()).toString('base64')}`
    await page.goto('about:blank')
    await page.setContent(homeScreen(picture), { waitUntil: 'load' })
    const widths = await page
      .locator('img')
      .evaluateAll((images) => images.map((image) => image.naturalWidth))
    console.log('ICON', icon, answer?.status, widths)
    if (widths.includes(0)) throw new Error('アイコンを読めません')
    await show('1_ホーム画面の再現')
  },
)
