import { expect, test } from 'vitest'
import { changeBody, createDigest } from '../../src/domain/digest'
import { newDigestId } from '../../src/domain/digest-id'

const YESTERDAY = new Date('2026-12-31T00:00:00.000Z')
const TODAY = new Date('2027-01-01T00:00:00.000Z')

const digest = (body: string) =>
  createDigest(newDigestId(), YESTERDAY, {
    title: '作り物の題名',
    genre: 'ゲーム',
    summary: '作り物の概要',
    body,
    claudePage: null,
  })

test.each([
  ['書き換える', { before: '2行目', after: '直した行' }, '1行目\n直した行\n3行目'],
  ['書き足す', { before: '3行目', after: '3行目\n4行目' }, '1行目\n2行目\n3行目\n4行目'],
  ['消す', { before: '1行目\n2行目', after: '1行目' }, '1行目\n3行目'],
  // 文字の置き換えの関数には、$& を「見つけた文字」と読むものがある
  ['記号を書く', { before: '2行目', after: '$&円' }, '1行目\n$&円\n3行目'],
])('%sと、そこだけが変わり、直した日時が新しくなる', (_, change, body) => {
  // Arrange
  const before = digest('1行目\n2行目\n3行目')

  // Act
  const changed = changeBody(before, change, TODAY)

  // Assert
  expect(changed).toEqual({
    ok: true,
    value: { ...before, body, updatedAt: '2027-01-01T00:00:00.000Z' },
  })
})

test('同じ書き足しがもう1度届いても、2回は足さない', () => {
  // Arrange
  const added = digest('1行目\n2行目')

  // Act
  const changed = changeBody(added, { before: '1行目', after: '1行目\n2行目' }, TODAY)

  // Assert
  expect(changed).toEqual({ ok: true, value: added })
})

test.each([
  ['本文にない文章', '4行目', '直す所がない'],
  ['本文に2つある文章', '行目', '直す所が2つ以上ある'],
])('%sを直そうとすると、直さずに理由を返す', (_, before, reason) => {
  // Act
  const changed = changeBody(digest('1行目\n2行目'), { before, after: '直した行' }, TODAY)

  // Assert
  expect(changed).toEqual({ ok: false, reason })
})
