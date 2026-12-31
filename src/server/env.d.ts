// Cloudflareが用意するものの型を、このサーバーに合わせて足す
declare namespace Cloudflare {
  interface GlobalProps {
    // テストから、Cloudflareと同じ入り口(exports.default)で呼べるようにする
    mainModule: typeof import('./index')
  }
}
