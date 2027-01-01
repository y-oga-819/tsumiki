import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newTaskId } from '../../src/domain/task-id'

const insert = (title: string, dueOn: string | null, finishedAt: string | null, needsMac = 0) =>
  env.DB.prepare(
    `INSERT INTO tasks (id, title, due_on, needs_mac, added_at, finished_at)
     VALUES (?, ?, ?, ?, '2027-01-02T00:00:00.000Z', ?)`,
  )
    .bind(newTaskId(), title, dueOn, needsMac, finishedAt)
    .run()

test.each([
  ['期限のないタスク', '期限なし', null],
  ['期限のあるタスク', '期限あり', '2027-01-10'],
])('%sを入れられる', async (_, title, dueOn) => {
  // Act & Assert
  expect((await insert(title, dueOn, null)).success).toBe(true)
})

test('残っているタスクに、同じ題名は2つ入らない', async () => {
  // Arrange
  await insert('電球を買う', null, null)

  // Act
  const second = insert('電球を買う', null, null)

  // Assert
  await expect(second).rejects.toThrow('UNIQUE')
})

test('前に終わらせたタスクと同じ題名は、もう1度入れられる', async () => {
  // Arrange
  await insert('傘を直す', null, '2026-12-01T00:00:00.000Z')
  await insert('傘を直す', null, '2026-12-20T00:00:00.000Z')

  // Act
  const again = await insert('傘を直す', null, null)

  // Assert
  expect(again.success).toBe(true)
})

test.each([
  ['暦にない期限', '2027-02-30', 0],
  ['日付の形ではない期限', '1月10日', 0],
  ['0でも1でもない印', null, 2],
])('%sは、入らない', async (title, dueOn, needsMac) => {
  // Act & Assert
  await expect(insert(title, dueOn, null, needsMac)).rejects.toThrow('CHECK')
})
