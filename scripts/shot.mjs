import { addJournalEntry } from '../src/server/journal'
import { scene } from './shoot.mjs'

const entry = (kind, day, title, headline) => ({
  kind,
  day,
  title,
  headline,
  body: '作り物の本文です。',
  writtenAt: `${day}T18:47:00.000Z`,
})

const entries = [
  entry('日記', '2027-01-05', '梅の枝に、つぼみを見つけた', '作り物の日記です。散歩の道を1本変えたら、角の家の梅が目に入った一日。'),
  entry('日記', '2027-01-04', '仕事始めと、減らした会議', '朝の会議を1つやめて、空いた30分で机の上を片付けた月曜日。'),
  entry('日記', '2027-01-03', '4日続いた読書', '2章を読み終えて、付せんが7枚になった。夜は早く寝た日曜日。'),
  entry('週報', '2027-01-03', '週のふり返り 12/28〜1/3', '片付けが3か所終わり、読書は4日続いた。散歩は2日だけなので、来週は朝に変える。'),
  entry('日記', '2027-01-02', '年賀状の返事を12枚', '住所が変わっていた3人に電話をしたら、どれも長話になった一日。'),
  entry('週報', '2026-12-27', '週のふり返り 12/21〜12/27', '大掃除の段取りを決め、本を1冊読み終えた。早起きは3日で止まった。'),
  entry('週報', '2026-12-20', '週のふり返り 12/14〜12/20', '贈り物を3つ選び終えた。会議が多く、読書は1日だけだった。'),
  entry('日記', '2027-01-01', '餅を焼きすぎた朝と、片付いた机', '朝は餅を焦がし、昼は机を片付け、夜は新しい本を読み始めた元日。'),
]

const fill = (env) =>
  entries.reduce(
    (before, each) => before.then(() => addJournalEntry(env.DB, each)),
    Promise.resolve(),
  )

const shot = (name, path, colorScheme) =>
  scene(fill, async ({ page, logIn, open, show }) => {
    await page.emulateMedia({ colorScheme })
    await logIn()
    await open(path)
    await page.locator('.cards li').first().waitFor()
    await show(name)
  })

await shot('1_日記のタブ', '/journal', 'light')
await shot('2_週報だけ_暗い画面', '/journal/weekly', 'dark')
