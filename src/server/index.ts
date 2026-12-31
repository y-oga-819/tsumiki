import { connector } from './connector'

export default {
  fetch(request) {
    switch (new URL(request.url).pathname) {
      case '/':
        return new Response('tsumikiは動いています')
      case '/mcp':
        return connector.fetch(request)
      default:
        return new Response('見つかりません', { status: 404 })
    }
  },
} satisfies ExportedHandler
