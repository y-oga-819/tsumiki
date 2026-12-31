# Cloudflareに出す

GitHubの Actions で「deploy」を選び、「Run workflow」を押すと、選んだブランチが https://tsumiki.toylabo.workers.dev に出ます。マージしただけでは出ません。検査(check)が通っていないコミットは、出す前に止まります。

## 最初の1回だけすること

GitHubがCloudflareに出すための鍵を作り、GitHubに入れます。鍵は、GitHubの入力欄にだけ貼ります。会話、PR、コードには貼りません。

1. Cloudflareの管理画面で、「Account settings」、「Access management」、「Account API tokens」の順に開き、「Create token」を押す。
2. 「Policies」で「Edit Cloudflare Workers」を選ぶ。名前は `tsumiki-github` にする。対象のアカウントを聞かれたら、自分のアカウントだけを選ぶ。
3. 「Continue to summary」、「Create token」の順に押し、出てきた鍵をコピーする。鍵が見えるのは、この1回だけ。
4. GitHubの [Secrets](https://github.com/y-oga-819/tsumiki/settings/secrets/actions) を開き、「New repository secret」で次の2つを入れる。

| 名前 | 入れるもの |
|---|---|
| `CLOUDFLARE_API_TOKEN` | 3でコピーした鍵 |
| `CLOUDFLARE_ACCOUNT_ID` | アカウントの番号(「Account ID」)。「Workers & Pages」の画面でコピーできる |

画面の名前は、12月31日にCloudflareの説明で確かめました。実際の画面と違うときは、説明を直します。

データベースなどを足すPRでは、この鍵にできることも足します。何を足すかは、そのPRに書きます。
