# Cloudflareに出す

GitHubの Actions で「deploy」を選び、「Run workflow」を押すと、`main` が https://tsumiki.toylabo.workers.dev に出ます。ほかのブランチからは出せません。マージしただけでは出ません。検査(check)が通っていないコミットは、出す前に止まります。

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
