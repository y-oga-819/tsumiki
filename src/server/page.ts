import type { Html } from '../html'
import { STYLE } from '../view/style'
import { withHeader } from './headers'

// どのページにも付ける外側
export const page = (body: Html, status: number, headers = new Headers()) =>
  new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>tsumiki</title>
<style>${STYLE}</style>
${body.html}</html>`,
    { status, headers: withHeader(headers, 'content-type', 'text/html; charset=utf-8') },
  )
