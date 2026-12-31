import { expect, test } from 'vitest'
import { callFromClaude, connectAsOwner } from './claude'

test('Claudeがつなぐと、tsumikiだと名乗る', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'テスト', version: '1' },
  })

  // Assert
  expect(await response.text()).toContain('"name":"tsumiki"')
})

test('道具の一覧には、つながりを確かめる道具だけがある', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/list', {})

  // Assert
  expect((await response.text()).match(/"name":"[^"]+"/g)).toEqual(['"name":"check_connection"'])
})

test('道具を呼ぶと、つながったと答える', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'check_connection',
    arguments: {},
  })

  // Assert
  expect(await response.text()).toContain('tsumikiにつながりました')
})
