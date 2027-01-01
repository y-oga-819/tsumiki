import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'

const insert = (kind: string, day: string) =>
  env.DB.prepare(
    `INSERT INTO journal (kind, day, title, headline, body, written_at)
     VALUES (?, ?, '作り物の題名', '作り物のひとこと', '作り物の本文', '2027-01-03T12:17:00.000Z')`,
  )
    .bind(kind, day)
    .run()

test.each([
  ['日記', '日記', '2027-01-01'],
  ['うるう日の日記', '日記', '2028-02-29'],
  ['日曜日の週報', '週報', '2027-01-03'],
])('%s を入れられる', async (_, kind, day) => {
  // Act & Assert
  expect((await insert(kind, day)).success).toBe(true)
})

test('同じ日の日記は、2つ入らない', async () => {
  // Arrange
  await insert('日記', '2027-02-01')

  // Act
  const second = insert('日記', '2027-02-01')

  // Assert
  await expect(second).rejects.toThrow('UNIQUE')
})

test.each([
  ['月曜日の週報', '週報', '2027-01-04'],
  ['暦にない日の日記', '日記', '2027-02-30'],
  ['日付の形ではない日記', '日記', '1月1日'],
  ['0を省いた日付の日記', '日記', '2027-1-1'],
  ['時刻の付いた日記', '日記', '2027-01-01T00:00:00Z'],
  ['決めていない種類', '月報', '2027-01-31'],
])('%s は、入らない', async (_, kind, day) => {
  // Act & Assert
  await expect(insert(kind, day)).rejects.toThrow('CHECK')
})
