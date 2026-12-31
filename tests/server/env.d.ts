declare namespace Cloudflare {
  interface Env {
    // テストだけで使う。migrations/ の中身
    MIGRATIONS: import('cloudflare:test').D1Migration[]
  }
}
