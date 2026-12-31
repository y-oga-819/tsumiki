import { OAuthProvider } from '@cloudflare/workers-oauth-provider'
import { connector } from './connector'
import { callback, login } from './login'

const DAY = 24 * 60 * 60

// ログインしていなくても開けるページ
const open = {
  fetch(request, env) {
    switch (new URL(request.url).pathname) {
      case '/':
        return new Response('tsumikiは動いています')
      case '/authorize':
        return login(request, env)
      case '/callback':
        return callback(request, env)
      default:
        return new Response('見つかりません', { status: 404 })
    }
  },
} satisfies ExportedHandler<Cloudflare.Env>

const withLogin = (origin: string) =>
  new OAuthProvider<Cloudflare.Env>({
    // つないだ印がない呼び出しは、connectorまで届かない
    apiRoute: '/mcp',
    apiHandler: { fetch: (request) => connector.fetch(request) },
    defaultHandler: open,
    authorizeEndpoint: '/authorize',
    tokenEndpoint: '/oauth/token',
    clientIdMetadataDocumentEnabled: true,
    // 使い続けている間は切れない。90日使わなければ切れる
    refreshTokenTTL: 90 * DAY,
    refreshTokenIdleTTL: 90 * DAY,
    resourceMetadata: { resource: `${origin}/mcp`, authorization_servers: [origin] },
  })

export default {
  fetch: (request, env, ctx) => withLogin(new URL(request.url).origin).fetch(request, env, ctx),
} satisfies ExportedHandler<Cloudflare.Env>
