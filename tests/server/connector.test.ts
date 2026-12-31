import { expect, test } from 'vitest'
import server from '../../src/server/index'

// Claudeが送ってくるものと同じ形の呼び出し
const requestFromClaude = (method: string, params: object) =>
  new Request<unknown, IncomingRequestCfProperties>('https://tsumiki.example/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })

test('Claudeがつなぐと、tsumikiだと名乗る', async () => {
  // Arrange
  const request = requestFromClaude('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'テスト', version: '1' },
  })

  // Act
  const response = await server.fetch(request)

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('"name":"tsumiki"')
})

test('道具の一覧には、つながりを確かめる道具だけがある', async () => {
  // Arrange
  const request = requestFromClaude('tools/list', {})

  // Act
  const response = await server.fetch(request)

  // Assert
  expect((await response.text()).match(/"name":"[^"]+"/g)).toEqual(['"name":"check_connection"'])
})

test('道具を呼ぶと、つながったと答える', async () => {
  // Arrange
  const request = requestFromClaude('tools/call', { name: 'check_connection', arguments: {} })

  // Act
  const response = await server.fetch(request)

  // Assert
  expect(await response.text()).toContain('tsumikiにつながりました')
})
