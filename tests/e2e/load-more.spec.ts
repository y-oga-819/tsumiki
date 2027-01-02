// 記事の一覧の続きが、ブラウザで足されるのを確かめる。スクリプトは public/load-more.js
import { expect, test } from '@playwright/test'
import { createArticle } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { addArticle } from '../../src/server/articles'
import { startSite } from './site'

const site = startSite()

// 新しい順に、記事1、記事2、…、記事120
test.beforeAll(async () => {
  const env = await site.env()
  await Promise.all(
    Array.from({ length: 120 }, (_, index) =>
      addArticle(
        env.DB,
        createArticle(newArticleId(), new Date(Date.UTC(2027, 0, 1) - index * 60_000), {
          url: `https://example.com/posts/${index + 1}`,
          title: `記事${index + 1}`,
          genre: null,
          foundBy: '自分',
          summary: '作り物の概要',
          guide: '作り物のガイド',
        }),
      ),
    ),
  )
})

test('終わりまで送ると、続きが足され、最後に全部だと分かる', async ({ page }) => {
  // Arrange
  await site.open(page, '/articles/later')
  await expect(page.getByRole('listitem')).toHaveCount(50)

  // Act
  await page.getByRole('link', { name: '記事50', exact: true }).scrollIntoViewIfNeeded()
  await page.getByRole('link', { name: '記事100', exact: true }).scrollIntoViewIfNeeded()

  // Assert
  await expect(page.getByText('ここまでで全部です(120本)。')).toBeAttached()
  // 同じ記事が2度並ばず、順番も変わらない
  await expect(page.getByRole('listitem').getByRole('heading')).toHaveText(
    Array.from({ length: 120 }, (_, index) => `記事${index + 1}`),
  )
})

test('続きの中の1本を開いて戻ると、同じ所が出る', async ({ page }) => {
  // Arrange
  await site.open(page, '/articles/later')
  await page.getByRole('link', { name: '記事50', exact: true }).scrollIntoViewIfNeeded()
  const opened = page.getByRole('link', { name: '記事90', exact: true })
  await opened.tap()
  await expect(page.getByRole('heading', { name: '読む前のガイド' })).toBeVisible()

  // Act
  await page.goBack()

  // Assert
  await expect(opened).toBeInViewport()
})

test('電波がなくて読み込めなければ、リンクが残る', async ({ page }) => {
  // Arrange
  await site.open(page, '/articles/later')
  await page.context().setOffline(true)
  const failed = page.waitForEvent('requestfailed')

  // Act
  await page.getByRole('link', { name: '記事50', exact: true }).scrollIntoViewIfNeeded()
  await failed

  // Assert
  await expect(page.getByRole('link', { name: '続きを読み込む' })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(50)
})

test('スクリプトを読めなくても、リンクを押すと、続きが出る', async ({ page }) => {
  // Arrange
  await page.route('**/load-more.js', (route) => route.abort())
  await site.open(page, '/articles/later')

  // Act
  await page.getByRole('link', { name: '続きを読み込む' }).tap()

  // Assert
  await expect(page.getByRole('listitem')).toHaveCount(100)
  await expect(page.getByRole('link', { name: '記事51', exact: true })).toBeInViewport()
})
