# tsumiki

目的と決めたことは `README.md` にある。会話、文書、コミットは日本語で書く。

## 動かし方

- `npm ci`: 依存をインストールする(Node 26以上)。
- `npm run dev`: 手元で動かす。
- `npm run check`: 整形、書き方(Oxlint)、型、テストをまとめて調べる。PRを出す前に通す。
- `npm run e2e`: ブラウザ(WebKit)を動かすテスト。初めてのときは、先に `npx playwright install --with-deps webkit` でブラウザを入れる。
- Cloudflareに出す: 本人が「リリースして」と言ったら、GitHub Actionsの「release」を動かす。マージでは出ない。番号の付け方と、前の版への戻し方は `docs/deploy.md`。

| 場所 | 入れるもの |
|---|---|
| `src/domain/` | 記事や日記などの形と計算。データベースも画面も知らない。サーバーと画面の両方から使う |
| `src/option.ts` | 値がないかもしれないものの型と、つなぎ方 |
| `src/result.ts` | うまくいかない理由があるものの型と、つなぎ方 |
| `src/html.ts` | HTMLを作る関数。埋め込んだ文字は、タグとして働かない形になる |
| `src/view/` | 画面のHTMLとスタイル。渡された記事を並べるだけで、データベースは知らない |
| `src/server/` | サーバー。`index.ts` が入り口、`login.ts` がGitHubのログイン、`authorize.ts` がClaudeとつなぐ画面、`screens.ts` が本人の読む画面、`check-task.ts` がタスクを終わらせるチェックのボタン、`check-body.ts` がタスクの本文のチェック欄、`connector.ts` がClaudeから呼ぶツール(日記と週報の分は `journal-tools.ts`、まとめの分は `digest-tools.ts`、本の分は `book-tools.ts`、本の章に書く分は `chapter-tools.ts`、画像の分は `image-tools.ts`、タスクの分は `task-tools.ts`)。Claudeとのつなぎ方は `docs/connect.md` |
| `public/` | アイコンと、画面で動かすスクリプト(`check-body.js` は、タスクの本文のチェック欄、`load-more.js` は、記事の一覧の続き、`another-article.js` は、ホームの読む記事の矢印)。ここに置いたファイルは、ログインしていない人にも、そのまま返る。記事や本の画像は置かない |
| `migrations/` | 表の変更。番号の順に足していき、`main` に入ったものは書き換えない。前のサーバーがそのまま動く形にする |
| `lint/` | Oxlintに足した、このリポジトリだけの決まり。どれを使うかは `.oxlintrc.json` に書く |
| `tests/` | テスト。`src/` と同じ並びにする。`tests/site/` だけは、サーバーの外側の `public/` も含めて、本番と同じ設定で動かして確かめる。`tests/e2e/` は、ブラウザを動かすテスト。画面のスクリプト(`public/` の `.js`)が動く所だけを確かめ、ほかは今までのテストに書く |
| `scripts/` | 写真を撮る部品 `shoot.mjs` |
| `wrangler.jsonc` | Cloudflareで動かすための設定 |

## 守ること

- このリポジトリは公開している。記事、感想、本の要約画像を入れない。テスト、見本、PRに貼る写真には、作り物の文章を使う。
- 鍵やトークンを、コード、PR、会話に書かない。
- 決まっていないことに気づいたら、自分で決めない。何が決まっていないかをPRに書いて聞く。
- テストを飛ばして通さない。
- 「正本」と書かない。`README.md` のように、ものの名前で呼ぶ。
- 言葉と型の名前は `docs/glossary.md` に合わせる。新しい言葉を使うときは、先にそこへ足す。「本棚」「道具」のように、ほかの言葉に言い換えない。
- 型の名前は、それだけを読んで何か分かるようにする。`Row` のように、何にでも当てはまる名前にしない。
- 画面のスクリプトは、`public/` に `.js` のファイルで置く。HTMLの中に書いたものや、ほかのサイトのものは、`screens.ts` の設定(Content-Security-Policy)でブラウザが止める。スクリプトが動かなくても、ボタンは使えるように作る。
- 記事や感想、日記を読み書きする入り口は、ログインの内側にだけ作る。Claudeからは `/mcp`、画面からは `screens.ts` の `pageForOwner`(画像は `onlyForOwner`)を通す。画面のボタンから書くときは、`onlyForOwner` に加えて、`check-task.ts` の `onlyFromTsumiki` で、tsumikiの画面から送られたかも確かめる。例外は、画像を送る `/uploads/` だけ。コネクタが作った、10分で切れる署名付きのURLだと確かめてから受け取る。`index.ts` の `open` には、誰の呼び出しも届くので、そこから直接は返さない。本人だと分かるまでは、KVにもデータベースにも書かない。書かせると、1日の書き込みの枠を他人に使い切られる。

## コード

- コメントとテストの名前は、日本語で書く。
- テストは `// Arrange` `// Act` `// Assert` のコメントで3つに分ける。準備が要らなければ `// Arrange` は書かない。Actが2回要るときは、テストを2つに分ける。同じ形の例を表で並べるテストのように、1つの式で確かめるときだけ `// Act & Assert` と書く。
- `const { a, b } = x` のように、項目を変数に展開するだけの行を書かない。`x.a` と書く。
- 関数型で書く。値を書き換えず、新しい値を作って返す。`let`、`push`、`delete` や、`forEach` の中での書き換えは使わない。小さい関数に分け、`map`、`filter`、`then` でつなぐ。データベースや通信の読み書きは、計算と混ぜずに端に寄せる。
- 順に進む処理は、チェインにする。待った値を次へ渡す所や、途中の `if` で返す所が当たる。つながないほうがよい所は、つながない理由を、コードのその場所にコメントで書く。PRの説明には書かない。
- 計算と型は、データベースや画面から切り離す。
- 名前を付けた関数とメソッドには、答えの型を書く。中身を読まずに、何が返るかを分かるようにする。`.map((found) => …)` のように、その場で渡す関数には書かない。
- 値がないかもしれないものは `Option`、理由があって止まるかもしれないものは `Result` で表す。書き方は、次の「つなぐ部品の使い方」に書いた。

次の6つは、Oxlintが止める(`npm run lint`)。止まったら、決まりを外さずにコードを直す。

- `Promise` の待ち忘れ
- 値の書き換え(`src/` だけ)
- 項目を変数に展開するだけの行
- 理由のコメントがない関数の中の `await`(`src/` だけ)
- 名前を付けた関数の、答えの型の書き忘れ(`src/` だけ)
- 型を見れば、答えが決まっている条件。例: `Option` を `=== null` と比べる(いつも `false` になる)

## つなぐ部品の使い方

ないかもしれない値と、理由があって止まるかもしれない処理は、`src/option.ts` と `src/result.ts` の4つの型で表し、値からそのままつなぐ。

|  | 待たない | データベースや通信を待つ |
|---|---|---|
| ないかもしれない | `Option` | `AsyncOption` |
| 理由で止まるかもしれない | `Result` | `AsyncResult` |

理由によって、あとの動きが変わるなら `Result`、変わらないなら `Option` にする。

```ts
toDay(text) // Option
  .asyncAndThen((day) => findJournalEntry(env.DB, '日記', day)) // データベースを待つ。ここから先は AsyncOption
  .map(journalPage)
  .unwrapOrElse(() => html`<p>この日記はありません。</p>`)
```

```ts
findStarted(request) // Result
  .andThen(readReturned(request)) // まだ Result
  .asyncAndThen(checkOwner(request, env)) // GitHubの返事を待つ。ここから先は AsyncResult
  .match({
    ok: (backTo) => welcome(env, backTo),
    startedElsewhere: () => refuse(400, '時間切れか、別のブラウザです。やり直してください。'),
    cancelled: () => refuse(400, 'ログインをやめました。'),
    notOwner: () => refuse(403, 'このアカウントでは、使えません。'),
  })
```

- 作る: `some(値)` か `none`、`ok(値)` か `fail('理由')`。待つ処理の答えは、`AsyncOption.from(…)` か `AsyncResult.from(…)` に渡す。
- データベースなどが返す `null` は、受け取った所で `optionOf` に通す。記事や本の項目は、表の列に合わせて `T | null` のままにする。

| したいこと | メソッド | 使える型 |
|---|---|---|
| 値を変える | `.map` | `Option`、`AsyncOption`、`Result` |
| 待つ処理で、値を変える | `.asyncMap` | `AsyncOption`、`AsyncResult` |
| 当てはまれば、その理由で止める | `.failIf` | `Result` |
| 次に呼ぶのが、計算 | `.andThen` | `AsyncOption`、`Result`、`AsyncResult` |
| 次に呼ぶのが、待つ処理 | `.asyncAndThen` | 4つとも。答えは、名前に `Async` が付く型になる |
| ないことを、理由に変える | `.okOr('理由')` | `Option`、`AsyncOption`。答えは `Result` か `AsyncResult` になる |
| なければ、止まったら、ほかのやり方を試す | `.orElse` | `AsyncOption`、`AsyncResult` |
| 終える。なければ、この答え | `.unwrapOrElse` | `AsyncOption` |
| 終える。うまくいったときと、理由ごとの答え | `.match` | `AsyncResult` |

- `.match` には、うまくいったときと、起こりうる理由の全部を、1行ずつ書く。
- 関数の答えの型には、その関数が返す理由だけを書く。
- 待つ関数の答えの型は、`Promise<Option<…>>` や `Promise<Result<…>>` ではなく、`AsyncOption<…>` や `AsyncResult<…>` と書く。
- `.asyncAndThen` は「次に呼ぶ処理が待つ」という意味で、その前が待っていたかどうかは表さない。`.andThen` と取り違えると、型の検査が止める。
- なくなることも、止まることもない処理は、`some(…)` や `ok(…)` で包まずに返し、`.map` か `.asyncMap` で渡す。包むのはメソッドがする。
- 理由の名前に `ok` は使わない。`.match` の `ok` の行と重なる。
- TypeScriptにない部品は、使う所が2つ以上できたときに、小さい関数で足す。

## コミットとPR

- 1本に、レビューする人の判断は1つ。
- PRの説明は `.github/pull_request_template.md` の形で書く。コマンドで出すPRには自動で入らないので、読んでから書く。
- 名前の変更、整形、依存の更新のような機械的な変更は、別のPRにする。
- 本体のコードが200行、全部で500行を超えたら、分けられないかを見直す。分けないなら、理由をPRに書く。
- コミットは意味のある単位に分け、`feat:` `fix:` `test:` `docs:` などを付ける。
- 見た目が変わるPRには、直す前と直したあとの写真を貼る。`shots/<PRの番号>` に撮る手順をpushすると、GitHub Actionsが撮って貼る。書き方は `docs/screenshots.md`。
- マージは本人がする。「LGTM」と書かれても、Claudeはマージしない。
- PRに付いた本人のコメントには、必ずPRの同じ場所に、「**Claudeより**」で始めて返信する。

### PRを積む

マージ先をすぐ下のPRのブランチにして出し、GitHubのStacked PRに登録する。登録を忘れると、上のPRが `main` ではなく、下のPRのブランチに入ってしまう。

- 登録: `echo '{"pull_requests":[下のPR,上のPR]}' | gh api -X POST repos/y-oga-819/tsumiki/stacks --input -`
- 足すとき: 足すPRだけを `stacks/Stackの番号/add` に送る。
- 確かめるとき: `gh api repos/y-oga-819/tsumiki/pulls/PRの番号 --jq .stack` で、番号が出ることを見る。
- 積んだPRのマージ先は、手で変えない。下のPRが入ると、GitHubが直す。
