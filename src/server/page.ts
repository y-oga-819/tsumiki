import type { Html } from '../html'
import { withHeader } from './headers'

// どのページにも付ける外側
export const page = (body: Html, status: number, headers = new Headers()) =>
  new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>tsumiki</title>
<style>:root{color-scheme:light dark}body{font:17px/1.8 system-ui;max-width:32rem;margin:3rem auto;padding:0 1.25rem}h1{font-size:1.4rem}button{font:inherit;min-height:48px;padding:0 1.25rem;margin:.5rem .5rem 0 0}</style>
${body.html}</html>`,
    { status, headers: withHeader(headers, 'content-type', 'text/html; charset=utf-8') },
  )
