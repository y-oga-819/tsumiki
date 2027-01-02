import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { articleList } from '../../src/view/article-list'

const item = {
  id: newArticleId(),
  title: '作り物の記事',
  url: 'https://example.com/posts/1',
  genre: '開発',
  foundBy: 'Claude',
  summary: '作り物の概要',
  // 日本では、もう1月2日
  addedAt: '2027-01-01T15:00:00.000Z',
  xPost: null,
  state: 'あとで読む',
  rating: null,
} as const

const onX = { ...item, xPost: { postedOn: '2027-01-02', comment: '作り物の\nひとこと' } } as const

test('記事の題名、概要、サイト、ジャンル、日本の日付を出す', () => {
  // Act
  const list = articleList('あとで読む', { articles: [item], hasMore: false }, []).html

  // Assert
  expect(list).toContain(`<a href="/articles/${item.id}">作り物の記事</a>`)
  expect(list).toContain('作り物の概要')
  expect(list).toContain('>開発</span>')
  expect(list).toContain('>example.com</span>')
  expect(list).toContain('>2027/1/2</span>')
})

test('ジャンルがなければ飛ばし、評価があれば出す', () => {
  // Arrange
  const rated = { ...item, genre: null, state: '読んだ', rating: '人に勧めたい' } as const

  // Act
  const list = articleList('読んだ', { articles: [rated], hasMore: false }, []).html

  // Assert
  expect(list).not.toContain('class="genre"')
  expect(list).toContain('>人に勧めたい</span>')
})

test('選んでいる絞り込みにだけ、印を付ける', () => {
  // Act
  const list = articleList('読んだ', { articles: [], hasMore: false }, []).html

  // Assert
  expect(list).toContain('<a href="/articles/finished" aria-current="page">読んだ</a>')
  expect(list).toContain('<a href="/articles/later">あとで読む</a>')
  expect(list).toContain('<a href="/articles">すべて</a>')
})

test.each([
  ['まだ読んでいない記事には、付けない', 'あとで読む', null, null],
  ['評価がある記事には、評価を出す', '読んだ', '人に勧めたい', '人に勧めたい'],
  ['評価がまだの記事には、状態を出す', '読んだ', null, '読んだ'],
  ['見送った記事には、状態を出す', '見送り', null, '見送り'],
] as const)('「すべて」で、終わった記事の印を、%s', (_, state, rating, expected) => {
  // Act
  const list = articleList(
    'すべて',
    {
      articles: [{ ...item, state, rating }],
      hasMore: false,
    },
    [],
  ).html

  // Assert
  expect(list.match(/<span class="done".*?>(.+?)<\/span>/)?.[1] ?? null).toBe(expected)
})

test.each([
  ['すべて', '記事は、まだありません。'],
  ['あとで読む', '「あとで読む」の記事はありません。'],
] as const)('「%s」に記事がなければ、「%s」と書く', (chosen, expected) => {
  // Act
  const list = articleList(chosen, { articles: [], hasMore: false }, []).html

  // Assert
  expect(list).toContain(expected)
})

test('「Xで紹介済み」で絞るリンクを出す', () => {
  // Act
  const list = articleList('Xで紹介済み', { articles: [onX], hasMore: false }, []).html

  // Assert
  expect(list).toContain('<a href="/articles/x" aria-current="page">Xで紹介済み</a>')
})

test.each([
  ['概要があれば、概要を出す', onX, '作り物の概要'],
  [
    '概要がなければ、Xでのひとことを「」に入れて出す',
    { ...onX, summary: null },
    '「作り物の\nひとこと」',
  ],
  ['どちらもなければ、行ごと出さない', { ...item, summary: null }, null],
  [
    'リンクだけの投稿でも、行ごと出さない',
    { ...onX, summary: null, xPost: { ...onX.xPost, comment: null } },
    null,
  ],
])('題名の下に、%s', (_, shown, expected) => {
  // Act
  const list = articleList('あとで読む', { articles: [shown], hasMore: false }, []).html

  // Assert
  expect(list.match(/<p class="summary">(.*?)<\/p>/s)?.[1] ?? null).toBe(expected)
})

const many = (count: number) =>
  Array.from({ length: count }, () => ({ ...item, id: newArticleId() }))

test('続きがあれば、50本を足した一覧の、今の最後の記事の所を開くリンクを出す', () => {
  // Arrange
  const shown = many(50)

  // Act
  const list = articleList('あとで読む', { articles: shown, hasMore: true }, []).html

  // Assert
  const last = `/articles/${shown.at(-1)?.id}`
  expect(list).toContain(`<a href="?shown=100#${last}">続きを読み込む</a>`)
  expect(list).toContain(`<li id="${last}">`)
})

test.each([
  ['続きを読み込んだあとなら、全部だと書く', 51, true],
  ['最初から全部出ていれば、何も書かない', 50, false],
])('続きがないとき、%s', (_, count, expected) => {
  // Act
  const list = articleList('あとで読む', { articles: many(count), hasMore: false }, []).html

  // Assert
  expect(list.includes(`ここまでで全部です(${count}本)。`)).toBe(expected)
  expect(list).not.toContain('続きを読み込む')
})
