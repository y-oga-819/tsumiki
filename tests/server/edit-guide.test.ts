import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { some } from '../../src/option'
import type { Article } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { addArticle, editGuide, findArticle } from '../../src/server/articles'

const addFinished = (guide: string) =>
  addArticle(env.DB, {
    id: newArticleId(),
    url: `https://example.com/${crypto.randomUUID()}`,
    title: crypto.randomUUID(),
    genre: '開発',
    foundBy: '自分',
    summary: '作り物の概要',
    guide,
    addedAt: '2026-12-31T00:00:00.000Z',
    xPost: null,
    reading: {
      state: '読んだ',
      // ガイドと同じ文章を入れて、感想まで直さないことを確かめる
      thoughts: guide,
      uses: guide,
      rating: '人に勧めたい',
      readOn: '2026-12-31',
      wantsReread: true,
    },
  } satisfies Article).then((result) => result.article)

test('ガイドを直すと、そこだけが変わり、感想と評価は残る', async () => {
  // Arrange
  const before = await addFinished('1行目\n2行目')

  // Act
  const edited = await editGuide(env.DB, before.id, { before: '2行目', after: '直した行' })

  // Assert
  const after = { ...before, guide: '1行目\n直した行' }
  expect(edited).toEqual({ ok: true, value: after })
  expect(await findArticle(env.DB, before.id)).toEqual(some(after))
})

test('2つの書き足しが同時に届いても、両方が残る', async () => {
  // Arrange
  const before = await addFinished('1つ目の図\n\n2つ目の図')

  // Act
  await Promise.all([
    editGuide(env.DB, before.id, { before: '1つ目の図', after: '1つ目の図\n足した行' }),
    editGuide(env.DB, before.id, { before: '2つ目の図', after: '2つ目の図\n足した行' }),
  ])

  // Assert
  expect(await findArticle(env.DB, before.id).map((found) => found.guide)).toEqual(
    some('1つ目の図\n足した行\n\n2つ目の図\n足した行'),
  )
})

test('同じ書き足しがもう1度届いても、2回は足さない', async () => {
  // Arrange
  const added = await addFinished('図の題\n足した行')

  // Act
  const edited = await editGuide(env.DB, added.id, { before: '図の題', after: '図の題\n足した行' })

  // Assert
  expect(edited).toEqual({ ok: true, value: added })
})

test('ない記事のガイドを直そうとすると、理由を返す', async () => {
  // Act
  const edited = await editGuide(env.DB, newArticleId(), { before: '前', after: '後' })

  // Assert
  expect(edited).toEqual({ ok: false, reason: '記事がない' })
})

test('ガイドがまだない記事のガイドを直そうとすると、理由を返す', async () => {
  // Arrange
  const added = await addArticle(env.DB, {
    id: newArticleId(),
    url: `https://example.com/${crypto.randomUUID()}`,
    title: crypto.randomUUID(),
    genre: null,
    foundBy: '自分',
    summary: null,
    guide: null,
    addedAt: '2026-03-04T15:00:00.000Z',
    xPost: { postedOn: '2026-03-05', comment: null },
    reading: { state: 'あとで読む' },
  })

  // Act
  const edited = await editGuide(env.DB, added.article.id, { before: '前', after: '後' })

  // Assert
  expect(edited).toEqual({ ok: false, reason: 'ガイドがまだない' })
})
