import { expect, test } from 'vitest'
import server from '../../src/server/index'

// Claudeが送ってくるものと同じ形の呼び出し
const call = (method: string, params: object) =>
  server.fetch(
    new Request('https://tsumiki.example/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-11-25',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }),
  )

test('Claudeがつなぐと、tsumikiだと名乗る', async () => {
  const response = await call('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'テスト', version: '1' },
  })

  expect(response.status).toBe(200)
  expect(await response.text()).toContain('"name":"tsumiki"')
})

test('道具の一覧には、つながりを確かめる道具だけがある', async () => {
  const names = (await (await call('tools/list', {})).text()).match(/"name":"[^"]+"/g)

  expect(names).toEqual(['"name":"check_connection"'])
})

test('道具を呼ぶと、つながったと答える', async () => {
  const response = await call('tools/call', { name: 'check_connection', arguments: {} })

  expect(await response.text()).toContain('tsumikiにつながりました')
})
