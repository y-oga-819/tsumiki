# Cloudflareに出す

会話で「リリースして」と言うと、Claudeが番号を決めて、`main` を https://tsumiki.toylabo.workers.dev に出します。

GitHubの画面から出すときは、Actions で「release」を選び、「Run workflow」で新しい番号を入れて押します。ブランチは `main` のままにします。`main` のいちばん新しいコミットにタグとリリースノートが付き、その版がCloudflareに出ます。マージしただけでは出ません。検査(check)が通っていないコミットは、タグが付く前に止まります。

| Actionsの名前 | すること | 使うとき |
|---|---|---|
| release | tag と deploy を続けて動かす | ふだん |
| tag | タグとリリースノートだけを付ける | 出さずに、番号だけを付けるとき |
| deploy | 選んだタグの版を出す | 前の版に戻すとき。release がタグを付けたあとで止まったとき |

Claudeは、次のコマンドで動かします。`deploy.yml` も同じ形です。

```bash
gh api -X POST repos/y-oga-819/tsumiki/actions/workflows/release.yml/dispatches -f ref=main -f 'inputs[tag]=v0.5.0'
```

release がタグを付けたあとで止まったら、同じ番号で deploy を動かします。コードを直したときは、次の番号で release を動かします。同じ番号のタグは、2度は付きません。

## 番号の付け方

タグは、PRごとではなく、出すたびに1つ付けます。番号は、前に出したときから入ったPRで決めます。

| 入ったPR | 上げる所 | 例 |
|---|---|---|
| 新しい機能(`feat:`)が1つでもある | 真ん中を上げ、最後を0にする | `v0.4.0` → `v0.5.0` |
| 新しい機能がない | 最後を上げる | `v0.5.0` → `v0.5.1` |

いちばん左は0のままです。1にする時期は決めていません。

## 前の版に戻す

会話で「前に戻して」と言うか、Actions の「deploy」に前のタグを入れて動かします。新しいタグは付きません。今どの版が出ているかは、Actions の「release」と「deploy」のうち、最後に成功したものの題名で分かります。GitHubの「Latest」は、いちばん新しいタグを指すだけで、戻しても変わりません。

戻るのはコードだけです。次の2つに気をつけます。

- **データベースは戻りません。** 前の版は、今の表のまま動きます。その版が使っている列や表を、あとの版で消していると動きません。
- **KVの置き場を足した版より前に戻すと、置き場のIDを書いていない版は、そのままでは出せません。** 前の版を出すと、サーバーと置き場のつながりが切れます。IDがないと、次に出すときに、同じ名前の置き場を作ろうとして断られます。中身は消えず、サーバーは戻した版のままです。置き場を足した版を出したら、すぐに `wrangler.jsonc` の `kv_namespaces` に `id` を書きます。IDは、deploy のログに `env.IMAGES (ID)` の形で出ます。Cloudflareの「KV」の画面でも見られます。画像の置き場(`IMAGES`)は `v0.5.0` で足し、IDは次の版から書いてあります。`v0.4.0` 以前に戻したあとは、`v0.5.0` ではなく、その次の版を出します。

## 最初の1回だけすること

GitHubがCloudflareに出すための鍵を作り、GitHubに入れます。鍵は、GitHubの入力欄にだけ貼ります。会話、PR、コードには貼りません。

1. Cloudflareの管理画面で、「Account settings」、「Access management」、「Account API tokens」の順に開き、「Create token」を押す。
2. 「Policies」で「Edit Cloudflare Workers」を選ぶ。名前は `tsumiki-github` にする。対象のアカウントを聞かれたら、自分のアカウントだけを選ぶ。
3. 「Continue to summary」、「Create token」の順に押し、出てきた鍵をコピーする。鍵が見えるのは、この1回だけ。
4. GitHubで、tsumikiの「Settings」、「Environments」の順に開き、「New environment」を押す。名前は `production` にする。
5. 「Deployment branches and tags」で、選んだものだけを許す設定にし、「Add deployment branch or tag rule」で、種類を「Branch」、名前を `main` にして足す。
6. 同じ画面の「Environment secrets」で、「Add environment secret」を押し、次の2つを入れる。

| 名前 | 入れるもの |
|---|---|
| `CLOUDFLARE_API_TOKEN` | 3でコピーした鍵 |
| `CLOUDFLARE_ACCOUNT_ID` | アカウントの番号(「Account ID」)。「Workers & Pages」の画面でコピーできる |

「Secrets and variables」のほうには入れません。そこに入れると、`main` 以外のブランチからも使えます。

画面の名前は、12月31日にCloudflareとGitHubの説明で確かめました。実際の画面と違うときは、説明を直します。

## 鍵に、データベースの許可を足す

表を作るために、`tsumiki-github` の鍵に「D1」の「Edit」を足します。許可を足しても、鍵の値は変わりません。新しい値が表示されたときだけ、GitHubに入れ直します。

1. 「Account API tokens」で `tsumiki-github` を選び、編集する画面を開く。
2. 許可を1行足し、「Account」、「D1」、「Edit」を選んで保存する。

## 出すときに起きること

表の変更(`migrations/`)は、サーバーより先に入ります。途中で失敗したら、サーバーは前のままです。そのため、表の変更は、前のサーバーがそのまま動く形にします。列や表を消すときは、使わなくなったサーバーを出したあとの、別のPRにします。
