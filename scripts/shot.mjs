import { addJournalEntry } from '../src/server/journal'
import { scene } from './shoot.mjs'

const diary = {
  kind: '日記',
  day: '2027-01-01',
  title: '餅を焼きすぎた朝と、片付いた机',
  headline: '作り物の日記です。朝は餅を焦がし、昼は机を片付け、夜は新しい本を読み始めた一日。',
  writtenAt: '2027-01-01T18:47:00.000Z',
  body: `元日の朝は、餅を4つ焼くところから始まりました。3つ目までは順調だったのに、話に夢中になっている間に、4つ目だけ真っ黒に。

## 机の片付け

昼からは、引き出しを1段ずつ空にしていきました。迷ったものは箱に入れて、1か月使わなければ手放す、と決めたのがよかったと思います。

- **1段目**: 使っていないケーブルを6本見つけた
- **2段目**: 去年の手帳が2冊。最後のページだけ写真に撮った
- **3段目**: 空になった。ここは空のまま使う

> 「空の引き出しがあると、次に何を入れようか考えなくて済むね」

夜は、[作り物の本](https://example.com/book)の1章を読みました。明日は2章の続きからです。`,
}

const weekly = {
  kind: '週報',
  day: '2027-01-03',
  title: '週のふり返り 12/28〜1/3',
  headline: '作り物の週報です。片付けが3か所終わり、読書は4日続いた。',
  writtenAt: '2027-01-03T12:17:00.000Z',
  body: `# やったこと

## 終わったこと

- **机の片付け**: 引き出し3段を空にした
- **年賀状**: 12枚に返事を書いた

## 続いていること

| こと | 続いた日数 | 来週 |
|---|---|---|
| 読書 | 4日 | 3章から |
| 散歩 | 2日 | 朝にする |

# 改善案

1. 散歩の時間を、夜から朝に変える。
2. 本は、机の上に1冊だけ置く。`,
}

const shot = (name, entry, path, colorScheme) =>
  scene(
    (env) => addJournalEntry(env.DB, entry),
    async ({ page, logIn, open, show }) => {
      await page.emulateMedia({ colorScheme })
      await logIn()
      await open(path)
      await page.getByText(entry.title).waitFor()
      await show(name)
    },
  )

await shot('1_日記', diary, '/journal/daily/2027-01-01', 'light')
await shot('2_週報_暗い画面', weekly, '/journal/weekly/2027-01-03', 'dark')
