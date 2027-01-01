# Claudeとつなぐ

tsumikiは、Claudeから「コネクタ」として使います。1度つなぐと、会話、タスク、決まった時刻の作業から呼べます。つなげるのは、GitHubの `y-oga-819` でログインした人だけです。

## 最初の1回だけすること

GitHubのログインを使うために、GitHubに「tsumiki」というアプリを登録し、その番号と鍵をCloudflareに入れます。鍵は、Cloudflareの入力欄にだけ貼ります。会話、PR、コードには貼りません。

1. GitHubの「Settings」、「Developer settings」、「OAuth Apps」の順に開き、「New OAuth App」を押す。
2. 次のとおりに入れて、「Register application」を押す。ほかは、そのままでよい。

   | 欄 | 入れるもの |
   |---|---|
   | Application name | `tsumiki` |
   | Homepage URL | `https://tsumiki.toylabo.workers.dev` |
   | Authorization callback URL | `https://tsumiki.toylabo.workers.dev/callback` |

3. 出てきた画面の「Client ID」を控える。「Generate a new client secret」を押し、出てきた鍵をコピーする。鍵が見えるのは、この1回だけ。
4. Cloudflareの「Workers & Pages」で `tsumiki` を選び、「Settings」の「Variables and Secrets」で「Add」を押す。種類は「Secret」を選び、次の2つを入れて「Deploy」を押す。

   | 名前 | 入れるもの |
   |---|---|
   | `GITHUB_CLIENT_ID` | 3で控えた「Client ID」 |
   | `GITHUB_CLIENT_SECRET` | 3でコピーした鍵 |

この2つがないと、サーバーを出す作業(deploy)が途中で止まります。

## つなぐ

1. claude.ai の「Customize」、「Connectors」を開く。前の `tsumiki` があれば、先に外す。サインインの方法は、あとから変えられないため。
2. 「Add custom connector」を押し、名前に `tsumiki`、URLに `https://tsumiki.toylabo.workers.dev/mcp` を入れる。
3. サインインの方法を聞かれたら「Sign in now」、「OAuth client」を聞かれたら「Use Claude's published identity」を選ぶ。
4. GitHubの画面が開くので、ログインして許可する。「tsumikiを、Claudeにつなぎますか？」と聞かれたら「つなぐ」を押す。

使い続けている間は、つなぎ直さなくてかまいません。90日使わないと切れます。

## 画面を開く

iPhoneのSafariで https://tsumiki.toylabo.workers.dev を開き、GitHubでログインします。「最初の1回だけすること」で登録したアプリを、そのまま使います。

ログインは90日もちます。開くたびに、そこから90日に延びます。iPhoneをなくしたときは、GitHubのアプリの画面で「Generate a new client secret」を押し、Cloudflareの `GITHUB_CLIENT_SECRET` を入れ替えます。前のログインは、全部使えなくなります。Claudeとのつながりは、切れません。
