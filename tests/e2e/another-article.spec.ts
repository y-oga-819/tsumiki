// ホームの矢印で、読む記事が替わるのを、ブラウザで確かめる。スクリプトは public/another-article.js
import { expect, test } from '@playwright/test'
import { createArticle } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { addArticle } from '../../src/server/articles'
import { startSite } from './site'

const site = startSite()

const MY_ARROW = '「自分が追加」を、別の1本に替える'
const CLAUDE_ARROW = '「Claudeが追加」を、別の1本に替える'

// 新しい順に、自分1、自分2、自分3。Claudeも同じ
test.beforeAll(async () => {
  const env = await site.env()
  await Promise.all(
    (['自分', 'Claude'] as const).flatMap((foundBy) =>
      [1, 2, 3].map((number) =>
        addArticle(
          env.DB,
          createArticle(newArticleId(), new Date(Date.UTC(2027, 0, 1) - number * 60_000), {
            url: `https://example.com/${foundBy}/${number}`,
            title: `${foundBy}${number}`,
            genre: null,
            foundBy,
            summary: '作り物の概要',
            guide: '作り物のガイド',
          }),
        ),
      ),
    ),
  )
})

test('矢印を続けて押すと、画面を開き直さずに、押した印の記事だけが替わる', async ({ page }) => {
  // Arrange
  await site.open(page, '/')
  // 開き直すと消える印を、読む記事の外に付けておく
  await page.getByRole('heading', { name: 'ホーム' }).evaluate((heading) => {
    heading.title = '開き直していない'
  })

  // Act
  await page.getByRole('link', { name: MY_ARROW }).tap()
  await expect(page.getByRole('link', { name: '自分2', exact: true })).toBeVisible()
  await page.getByRole('link', { name: CLAUDE_ARROW }).tap()

  // Assert
  await expect(page.getByRole('link', { name: 'Claude2', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '自分2', exact: true })).toBeVisible()
  await expect(page.getByTitle('開き直していない')).toBeAttached()
})

test('替えた記事を開いて戻ると、同じ記事が出る', async ({ page }) => {
  // Arrange
  await site.open(page, '/')
  await page.getByRole('link', { name: MY_ARROW }).tap()
  await page.getByRole('link', { name: '自分2', exact: true }).tap()
  await expect(page.getByRole('heading', { name: '読む前のガイド' })).toBeVisible()

  // Act
  await page.goBack()

  // Assert
  await expect(page.getByRole('link', { name: '自分2', exact: true })).toBeVisible()
})

test('スクリプトを読めなくても、矢印を押すと、次の1本が出る', async ({ page }) => {
  // Arrange
  await page.route('**/another-article.js', (route) => route.abort())
  await site.open(page, '/')

  // Act
  await page.getByRole('link', { name: MY_ARROW }).tap()

  // Assert
  await expect(page.getByRole('link', { name: '自分2', exact: true })).toBeVisible()
})
