export default {
  fetch(request) {
    return new URL(request.url).pathname === '/'
      ? new Response('tsumikiは動いています')
      : new Response('見つかりません', { status: 404 })
  },
} satisfies ExportedHandler
