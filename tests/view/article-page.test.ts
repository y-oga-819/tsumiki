import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import type { Article } from '../../src/domain/article'
import { articlePage } from '../../src/view/article-page'

const article: Article = {
  id: newArticleId(),
  url: 'https://example.com/posts/1',
  title: '作り物の記事',
  genre: '開発',
  foundBy: '自分',
  summary: '作り物の概要',
  guide: '**論点**: 作り物のガイド',
  addedAt: '2027-01-01T00:00:00.000Z',
  xPost: null,
  reading: { state: 'あとで読む' },
}

const finished: Article = {
  ...article,
  reading: {
    state: '読んだ',
    thoughts: '1行目\n**そのまま**',
    uses: '- 作り物の場面',
    rating: '人に勧めたい',
    readOn: '2027-01-02',
    wantsReread: true,
  },
}

test('ガイドを、Markdownとして読んで出す', () => {
  // Act
  const page = articlePage(article).html

  // Assert
  expect(page).toContain('<strong>論点</strong>: 作り物のガイド')
})

test('概要とガイドがまだない記事には、ガイドがまだないと書き、空の欄は出さない', () => {
  // Act
  const page = articlePage({
    ...article,
    summary: null,
    guide: null,
    xPost: { postedOn: '2026-03-05', comment: null },
  }).html

  // Assert
  expect(page).toContain('読む前のガイドは、まだありません。')
  expect(page).not.toContain('<h2>読む前のガイド</h2>')
  expect(page).not.toContain('<p></p>')
})

test('Xで紹介したときのひとことは、改行も記号も変えずに出す', () => {
  // Act
  const page = articlePage({
    ...article,
    xPost: { postedOn: '2026-03-05', comment: '1行目\n**そのまま**' },
  }).html

  // Assert
  expect(page).toContain('<p class="as-written">1行目\n**そのまま**</p>')
})

test.each([
  ['リンクだけの投稿なら', { postedOn: '2026-03-05', comment: null }],
  ['紹介していなければ', null],
] as const)('%s、ひとことの欄を出さない', (_, xPost) => {
  // Act
  const page = articlePage({ ...article, xPost }).html

  // Assert
  expect(page).not.toContain('ひとこと')
})

test.each([
  [
    '登録したあとに紹介したなら、両方の日',
    '2027-01-01T00:00:00.000Z',
    '2027年1月1日に追加、2027年1月2日にXで紹介',
  ],
  [
    'Xから移したなら、紹介した日だけ',
    '2027-01-01T15:00:00.000Z',
    '見つけた人は自分、2027年1月2日にXで紹介',
  ],
])('%sを出す', (_, addedAt, expected) => {
  // Act
  const page = articlePage({
    ...article,
    addedAt,
    xPost: { postedOn: '2027-01-02', comment: null },
  }).html

  // Assert
  expect(page).toContain(expected)
})

test('元の記事へ進むリンクを出す', () => {
  // Act
  const page = articlePage(article).html

  // Assert
  expect(page).toContain('<a href="https://example.com/posts/1">')
})

test.each([
  ['あとで読む', article.reading, '/articles/later'],
  ['読んだ', finished.reading, '/articles/finished'],
  ['見送り', { state: '見送り' }, '/articles'],
] as const)('「%s」の記事からは、その記事が並ぶ一覧へ戻る', (_, reading, expected) => {
  // Act
  const page = articlePage({ ...article, reading }).html

  // Assert
  expect(page).toContain(`<a class="back" href="${expected}">`)
})

test('あとで読む記事には、感想の欄を出さない', () => {
  // Act
  const page = articlePage(article).html

  // Assert
  expect(page).not.toContain('感想')
})

test('感想は本人の言葉なので、改行も記号も変えずに出す', () => {
  // Act
  const page = articlePage(finished).html

  // Assert
  expect(page).toContain('<p class="as-written">1行目\n**そのまま**</p>')
})

test('評価、読了日、読み返したいかを出す', () => {
  // Act
  const page = articlePage(finished).html

  // Assert
  expect(page).toContain('人に勧めたい、2027年1月2日に読了、読み返したい')
})

test.each([
  ['タグ', '<script>alert(1)</script>', '<script'],
  ['スクリプトを動かすリンク', '[押す](javascript:alert(1))', 'href="javascript:'],
  ['ほかのサイトの画像', '![絵](https://example.com/a.png)', '<img'],
])('ガイドに%sが混ざっていても、働かせない', (_, guide, dangerous) => {
  // Act
  const page = articlePage({ ...article, guide }).html

  // Assert
  expect(page).not.toContain(dangerous)
})
