import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import type { Article, XPost } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { addArticle, pickUnread } from '../../src/server/articles'

const onX: XPost = { postedOn: '2026-12-20', comment: null }

const add = (
  title: string,
  addedAt: string,
  foundBy: Article['foundBy'],
  xPost: XPost | null = null,
  state: 'あとで読む' | '見送り' = 'あとで読む',
) =>
  addArticle(env.DB, {
    id: newArticleId(),
    url: `https://example.com/${title}`,
    title,
    genre: null,
    foundBy,
    summary: '作り物の概要',
    guide: '作り物のガイド',
    addedAt,
    xPost,
    reading: { state },
  })

// 足した順ではなく、日時の順に選ぶことを見るため、順番を混ぜて足す
beforeAll(async () => {
  await add('自分の2番目', '2026-12-30', '自分')
  await add('自分の1番目', '2026-12-31', '自分')
  await add('自分の3番目', '2026-12-29', '自分')
  await add('見送った', '2027-01-01', '自分', null, '見送り')
  await add('Xで紹介した', '2027-01-02', '自分', onX)
})

test.each([
  ['いちばん新しい記事', 0, '自分の1番目'],
  ['1本を飛ばすと、次に新しい記事', 1, '自分の2番目'],
  ['最後の記事', 2, '自分の3番目'],
  ['全部を飛ばすと、いちばん新しい記事に戻る', 3, '自分の1番目'],
])('%s', async (_, turn, title) => {
  // Act
  const picked = await pickUnread(env.DB, '自分', turn).map((found) => found.article.title)

  // Assert
  expect(picked).toMatchObject({ some: true, value: title })
})

test('見送った記事と、Xで紹介した記事は、「自分」の記事に数えない', async () => {
  // Act
  const others = await pickUnread(env.DB, '自分', 0).map((found) => found.others)

  // Assert
  expect(others).toMatchObject({ some: true, value: 2 })
})

test('Xで紹介した記事は、「Xで紹介済み」で選ぶ', async () => {
  // Act
  const picked = await pickUnread(env.DB, 'Xで紹介済み', 0).map((found) => ({
    title: found.article.title,
    xPost: found.article.xPost,
    others: found.others,
  }))

  // Assert
  expect(picked).toMatchObject({
    some: true,
    value: { title: 'Xで紹介した', xPost: onX, others: 0 },
  })
})

test('その印の記事が1本もなければ、選ばない', async () => {
  // Act
  const picked = await pickUnread(env.DB, 'Claude', 0)

  // Assert
  expect(picked.some).toBe(false)
})
