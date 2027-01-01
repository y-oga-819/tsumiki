import { OAuthProvider } from '@cloudflare/workers-oauth-provider'
import { authorize } from './authorize'
import { connector } from './connector'
import { callback } from './login'
import { article, finished, readLater } from './screens'

const DAY = 24 * 60 * 60

// ログインしていない人の呼び出しも届く。記事や感想を返すのは、screens.ts の画面だけにする
const open = {
  fetch(request, env) {
    const pathname = new URL(request.url).pathname
    switch (pathname) {
      case '/':
        return readLater(request, env)
      case '/finished':
        return finished(request, env)
      case '/health':
        return new Response('tsumikiは動いています')
      case '/authorize':
        return authorize(request, env)
      case '/callback':
        return callback(request, env)
      default:
        return pathname.startsWith('/articles/')
          ? article(request, env)
          : new Response('見つかりません', { status: 404 })
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>

const withLogin = (origin: string) =>
  new OAuthProvider<Cloudflare.Env>({
    // トークンがない呼び出しは、connectorまで届かない
    apiRoute: '/mcp',
    apiHandler: { fetch: (request) => connector.fetch(request) },
    defaultHandler: open,
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    clientIdMetadataDocumentEnabled: true,
    // Claudeの名乗りだけを控える。ほかの名乗りまで控えると、他人がKVに書ける
    clientIdMetadataDocumentFallback: {
      eligible: (clientId) => clientId.startsWith('https://claude.ai/'),
    },
    // 使い続けている間は切れない。90日使わなければ切れる
    refreshTokenTTL: 90 * DAY,
    refreshTokenIdleTTL: 90 * DAY,
    resourceMetadata: { resource: `${origin}/mcp`, authorization_servers: [origin] },
  })

export default {
  fetch: (request, env, ctx) => withLogin(new URL(request.url).origin).fetch(request, env, ctx),
} satisfies ExportedHandler<Cloudflare.Env>
