import type { Html } from '../html'
import { STYLE } from '../view/style'
import { withHeader } from './headers'

// どのページにも付ける外側。アイコンは public/ に置いた1枚を、iPhoneのホーム画面と、ブラウザのタブの両方で使う
export const page = (body: Html, status: number, headers = new Headers()): Response =>
  new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>tsumiki</title>
<link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="icon" href="/apple-touch-icon.png">
<style>${STYLE}</style>
${body.html}</html>`,
    { status, headers: withHeader(headers, 'content-type', 'text/html; charset=utf-8') },
  )
