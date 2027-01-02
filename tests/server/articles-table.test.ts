import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'

const later = {
  normalized_url: 'example.com/later',
  url: 'https://example.com/later',
  title: '作り物の記事',
  found_by: '自分',
  summary: '作り物の概要',
  guide: '作り物のガイド',
  added_at: '2026-12-31T00:00:00.000Z',
  state: 'あとで読む',
}

const read = {
  ...later,
  normalized_url: 'example.com/read',
  state: '読んだ',
  thoughts: '作り物の感想',
  uses: '特になし',
  wants_reread: 0,
}

const insert = (row: Record<string, string | number>) =>
  env.DB.prepare(
    `INSERT INTO articles (id, ${Object.keys(row)}) VALUES (?, ${Object.keys(row).map(() => '?')})`,
  )
    .bind(crypto.randomUUID(), ...Object.values(row))
    .run()

test.each([
  ['あとで読む記事', later],
  ['評価も読了日もまだない、読んだ記事', read],
  [
    'リンクだけをXに投稿した記事',
    { ...later, normalized_url: 'example.com/x', x_posted_on: '2026-03-05' },
  ],
  [
    '概要とガイドがまだない、Xに投稿した記事',
    {
      ...later,
      normalized_url: 'example.com/x-only',
      summary: '',
      guide: '',
      x_posted_on: '2026-03-05',
    },
  ],
])('%s を入れられる', async (_, row) => {
  // Act & Assert
  expect((await insert(row)).success).toBe(true)
})

test('同じ記事は、2つ入らない', async () => {
  // Arrange
  await insert({ ...later, normalized_url: 'example.com/twice' })

  // Act
  const second = insert({ ...later, normalized_url: 'example.com/twice' })

  // Assert
  await expect(second).rejects.toThrow('UNIQUE')
})

test.each([
  ['評価の付いた、あとで読む記事', { ...later, rating: '読んでよかった' }],
  ['感想の付いた、見送りの記事', { ...later, state: '見送り', thoughts: '作り物の感想' }],
  ['感想のない、読んだ記事', { ...later, state: '読んだ' }],
  ['決めていない状態の記事', { ...later, state: '読みかけ' }],
  ['暦にない日に、Xに投稿した記事', { ...later, x_posted_on: '2026-02-30' }],
  ['概要とガイドがないのに、Xに投稿していない記事', { ...later, summary: '', guide: '' }],
  ['概要だけがある、Xに投稿した記事', { ...later, guide: '', x_posted_on: '2026-03-05' }],
  ['ガイドだけがある、Xに投稿した記事', { ...later, summary: '', x_posted_on: '2026-03-05' }],
  ['投稿した日のない、Xのひとこと', { ...later, x_comment: '作り物のひとこと' }],
])('%s は、入らない', async (_, row) => {
  // Act & Assert
  await expect(insert({ ...row, normalized_url: 'example.com/broken' })).rejects.toThrow('CHECK')
})
