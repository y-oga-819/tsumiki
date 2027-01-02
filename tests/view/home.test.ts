import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { newBookId } from '../../src/domain/book-id'
import { newImageId } from '../../src/domain/image-id'
import { home, type HomeItems } from '../../src/view/home'

const nothing: HomeItems = {
  journal: [],
  picked: [],
  turns: { 自分: 0, Claude: 0, Xで紹介済み: 0 },
  reading: [],
  unread: [],
}

const article = {
  id: newArticleId(),
  title: '作り物の記事',
  url: 'https://example.com/posts/1',
  genre: null,
  foundBy: '自分',
  summary: '作り物の概要',
  addedAt: '2027-01-01T00:00:00.000Z',
  xPost: null,
  state: 'あとで読む',
  rating: null,
} as const

const book = {
  id: newBookId(),
  title: '作り物の本',
  cover: newImageId(),
  chapters: 10,
  finishedChapters: 4,
}

// 画面に見える文字だけを、続けて読む
const textOf = (items: Partial<HomeItems>): string =>
  home({ ...nothing, ...items }, '2027-01-02')
    .html.replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')

test('何もないときは、ないと書く', () => {
  // Act
  const text = textOf({})

  // Assert
  expect(text).toContain('日記と週報は、まだありません。')
  expect(text).toContain('あとで読む記事はありません。')
  expect(text).toContain('まだ読んでいない本はありません。')
})

test.each([
  ['昨日の日記には、日付を出さない', '日記', '2027-01-01', '日記 題名'],
  ['もっと前の日記には、日付を出す', '日記', '2026-12-31', '日記 12月31日 題名'],
  ['週報には、どの週かを出す', '週報', '2027-01-03', '週報 12月28日〜1月3日 題名'],
] as const)('%s', (_, kind, day, expected) => {
  // Act
  const text = textOf({ journal: [{ kind, day, title: '題名' }] })

  // Assert
  expect(text).toContain(expected)
})

test('読む記事の題名を押すと記事が、左の絵を押すと一覧が開く', () => {
  // Act
  const page = home({ ...nothing, picked: [{ article, others: 2 }] }, '2027-01-02').html

  // Assert
  expect(page).toContain(`<a href="/articles/${article.id}">作り物の記事</a>`)
  expect(page).toMatch(/href="\/articles\/later"\s+aria-label="「あとで読む」の一覧"/)
})

test('矢印を押すと、その印の記事だけが、次の1本に替わる', () => {
  // Act
  const page = home(
    {
      ...nothing,
      picked: [{ article, others: 2 }],
      turns: { 自分: 1, Claude: 3, Xで紹介済み: 0 },
    },
    '2027-01-02',
  ).html

  // Assert
  expect(page).toContain('href="/?self=2&amp;claude=3&amp;x=0#to-read"')
})

test('ほかに記事がなければ、矢印を出さない', () => {
  // Act
  const page = home({ ...nothing, picked: [{ article, others: 0 }] }, '2027-01-02').html

  // Assert
  expect(page).not.toContain('別の1本に替える')
})

test('Xで紹介した記事は、Xで紹介済みの一覧へ進める', () => {
  // Arrange
  const onX = { ...article, xPost: { postedOn: '2026-12-20', comment: null } } as const

  // Act
  const page = home({ ...nothing, picked: [{ article: onX, others: 2 }] }, '2027-01-02').html

  // Assert
  expect(page).toMatch(/href="\/articles\/x"\s+aria-label="「Xで紹介済み」の一覧"/)
})

test.each([
  ['読んだ章があれば、全部の章と並べる', 4, 10, '4 / 10章'],
  ['まだ1章も読んでいなければ、全部の章の数だけ', 0, 10, '全10章'],
  ['目次が分からない本', 0, 0, '目次なし'],
])('本には、読んだ章の数を出す: %s', (_, finishedChapters, chapters, expected) => {
  // Act
  const text = textOf({ reading: [{ ...book, finishedChapters, chapters }] })

  // Assert
  expect(text).toContain(`作り物の本 ${expected}`)
})

test('読んでいる本があれば、まだ読んでいない本は出さない', () => {
  // Act
  const text = textOf({ reading: [book], unread: [{ ...book, title: 'まだ読んでいない本' }] })

  // Assert
  expect(text).toContain('読んでいる本')
  expect(text).not.toContain('まだ読んでいない本')
})

test('読んでいる本がなければ、次に読む本を出す', () => {
  // Act
  const text = textOf({ unread: [book] })

  // Assert
  expect(text).toContain('次に読む本')
  expect(text).toContain('作り物の本')
})

test('書影がない本は、題名を枠の中に出す', () => {
  // Act
  const page = home({ ...nothing, reading: [{ ...book, cover: null }] }, '2027-01-02').html

  // Assert
  expect(page).toContain('<div class="cover"><span>作り物の本</span></div>')
})
