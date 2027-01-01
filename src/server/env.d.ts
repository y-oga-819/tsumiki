// Cloudflareが用意するものの型を、このサーバーに合わせて足す
declare namespace Cloudflare {
  interface GlobalProps {
    // テストから、Cloudflareと同じ入り口(exports.default)で呼べるようにする
    mainModule: typeof import('./index')
  }

  interface Env {
    OAUTH_KV: KVNamespace
    // 本の要約などの画像を置く場所
    IMAGES: KVNamespace
    // 記事と感想を置くデータベース
    DB: D1Database
    OAUTH_PROVIDER: import('@cloudflare/workers-oauth-provider').OAuthHelpers
    // GitHubのアカウントの番号。名前は変えられるが、番号は変わらない
    OWNER_GITHUB_ID: string
    GITHUB_CLIENT_ID: string
    GITHUB_CLIENT_SECRET: string
  }
}
