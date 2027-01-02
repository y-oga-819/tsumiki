import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { addArticle, findArticle } from '../../src/server/articles'
import { type Article, createArticle } from '../../src/domain/article'
import { AsyncOption, optionOf, some } from '../../src/option'
import { callFromClaude, connectAsOwner } from './claude'

test('Claudeがつなぐと、tsumikiだと名乗る', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'テスト', version: '1' },
  })

  // Assert
  expect(await response.text()).toContain('"name":"tsumiki"')
})

test('Claudeに、MCPで使えるツールの一覧を返す', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/list', {})

  // Assert
  expect((await response.text()).match(/"name":"[^"]+"/g)).toEqual([
    '"name":"check_connection"',
    '"name":"add_article"',
    '"name":"import_article"',
    '"name":"list_articles"',
    '"name":"read_article"',
    '"name":"add_thoughts"',
    '"name":"rate_article"',
    '"name":"change_article_state"',
    '"name":"write_guide"',
    '"name":"edit_guide"',
    '"name":"add_journal_entry"',
    '"name":"list_journal"',
    '"name":"read_journal_entry"',
    '"name":"add_digest"',
    '"name":"import_digest"',
    '"name":"edit_digest"',
    '"name":"list_digests"',
    '"name":"read_digest"',
    '"name":"add_book"',
    '"name":"add_chapters"',
    '"name":"add_book_thoughts"',
    '"name":"rate_book"',
    '"name":"change_book_state"',
    '"name":"set_book_cover"',
    '"name":"import_book"',
    '"name":"list_books"',
    '"name":"read_book"',
    '"name":"add_chapter_thoughts"',
    '"name":"write_chapter_summary"',
    '"name":"prepare_image_uploads"',
    '"name":"add_task"',
    '"name":"list_tasks"',
    '"name":"read_task"',
    '"name":"finish_task"',
    '"name":"edit_task"',
    '"name":"edit_task_body"',
    '"name":"import_x_posts"',
  ])
})

test('check_connection を呼ぶと、つながったと答える', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'check_connection',
    arguments: {},
  })

  // Assert
  expect(await response.text()).toContain('tsumikiにつながりました')
})

// 表に入った記事を、URLから読む
const findByUrl = (url: string) =>
  AsyncOption.from(
    env.DB.prepare('SELECT id FROM articles WHERE url = ?')
      .bind(url)
      .first<Pick<Article, 'id'>>()
      .then(optionOf),
  ).asyncAndThen((row) => findArticle(env.DB, row.id))

const article = {
  url: 'https://example.com/posts/from-claude',
  title: '作り物の記事',
  genre: null,
  foundBy: 'Claude',
  summary: '作り物の概要',
  guide: '作り物のガイド',
}

test('Claudeから記事を足すと、足した記事が返る', async () => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'add_article',
    arguments: article,
  })

  // Assert
  expect(await response.text()).toContain(String.raw`\"added\":true`)
})

test.each([
  ['URLではないもの', { ...article, url: '作り物の記事' }],
  ['空の題名', { ...article, title: ' ' }],
  ['決めていないジャンル', { ...article, genre: '趣味' }],
])('%s は、足さずに断る', async (_, broken) => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'add_article',
    arguments: broken,
  })

  // Assert
  expect(await response.text()).toContain('"isError":true')
})

// Notionにある、読んだ記事の代わり
const fromNotion = {
  ...article,
  url: 'https://example.com/posts/from-notion',
  title: 'Notionにある作り物の記事',
  addedAt: '2026-12-20T13:05:40.123Z',
  reading: {
    state: '読んだ',
    thoughts: '  作り物の感想\n\n\n- 2つ目。 \n',
    uses: '作り物の場面',
    rating: '人に勧めたい',
    readOn: '2026-12-22',
    wantsReread: true,
  },
}

test.each([
  ['読んだ記事', fromNotion],
  [
    '評価と読了日がない記事',
    {
      ...fromNotion,
      url: 'https://example.com/posts/not-rated',
      title: '評価がない作り物の記事',
      reading: { ...fromNotion.reading, rating: null, readOn: null },
    },
  ],
  [
    'まだ読んでいない記事',
    {
      ...fromNotion,
      url: 'https://example.com/posts/not-read',
      title: '読んでいない作り物の記事',
      reading: { state: 'あとで読む' },
    },
  ],
])('Notionから移した%sは、日付も感想も元のまま入る', async (_, moved) => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'import_article',
    arguments: moved,
  })

  // Assert
  // 返事は、ツールが動き終える前に届き始める。最後まで読んでから、表を見る
  expect(await response.text()).toContain(String.raw`\"added\":true`)
  expect(await findByUrl(moved.url)).toEqual(
    some({ id: expect.any(String), xPost: null, ...moved }),
  )
})

test('同じURLの記事がもうあれば、移さずに前の記事を残す', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const before = await addArticle(
    env.DB,
    createArticle(newArticleId(), new Date(), {
      ...article,
      url: 'https://example.com/posts/already-here',
      title: 'もうある作り物の記事',
      foundBy: 'Claude',
    }),
  )

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'import_article',
    arguments: { ...fromNotion, url: before.article.url },
  })

  // Assert
  expect(await response.text()).toContain(String.raw`\"added\":false`)
  expect(await findByUrl(before.article.url)).toEqual(some(before.article))
})

test.each([
  ['時刻のない、足した日', { ...fromNotion, addedAt: '2026-12-20' }],
  ['暦にない読了日', { ...fromNotion, reading: { ...fromNotion.reading, readOn: '2026-02-30' } }],
  ['感想のない、読んだ記事', { ...fromNotion, reading: { state: '読んだ' } }],
  ['Notionだけにある状態', { ...fromNotion, reading: { state: '読んでいる' } }],
])('%sは、移さずに断る', async (_, broken) => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'import_article',
    arguments: { ...broken, url: 'https://example.com/posts/broken' },
  })

  // Assert
  expect(await response.text()).toContain('"isError":true')
})

test('足した記事を、一覧と識別子のどちらからも読める', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const added = await addArticle(
    env.DB,
    createArticle(newArticleId(), new Date(), {
      ...article,
      genre: '学習',
      foundBy: 'Claude',
    }),
  )

  // Act
  const [list, one] = await Promise.all([
    callFromClaude(tokens.access_token, 'tools/call', {
      name: 'list_articles',
      arguments: { state: 'あとで読む' },
    }),
    callFromClaude(tokens.access_token, 'tools/call', {
      name: 'read_article',
      arguments: { id: added.article.id },
    }),
  ])

  // Assert
  expect(await list.text()).toContain('作り物の記事')
  expect(await one.text()).toContain('作り物のガイド')
})

test('一覧の記事に、画面で開くURLを付ける', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const id = newArticleId()
  await addArticle(
    env.DB,
    createArticle(id, new Date(), {
      ...article,
      url: 'https://example.com/posts/with-page',
      title: '画面で開く記事',
      foundBy: 'Claude',
    }),
  )

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'list_articles',
    arguments: {},
  })

  // Assert
  expect(await response.text()).toContain(`https://tsumiki.example/articles/${id}`)
})

test('ない識別子を読むと、ないと答える', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const id = newArticleId()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'read_article',
    arguments: { id },
  })

  // Assert
  expect(await response.text()).toContain(`${id} の記事はありません`)
})

test('Claudeから感想を書いて評価を付けると、読んだ記事として読める', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const id = newArticleId()
  await addArticle(
    env.DB,
    createArticle(id, new Date(), {
      ...article,
      url: 'https://example.com/posts/to-read',
      title: '感想を書く記事',
      foundBy: 'Claude',
    }),
  )
  await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'add_thoughts',
    arguments: { id, thoughts: '作り物の感想', uses: '特になし' },
  })

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'rate_article',
    arguments: { id, rating: '読んでよかった' },
  })

  // Assert
  const text = await response.text()
  expect(text).toContain('作り物の感想')
  expect(text).toContain('読んでよかった')
})

test('Claudeからガイドに図を入れると、ほかの文章と感想は変わらない', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const moved = {
    ...fromNotion,
    url: 'https://example.com/posts/with-figure',
    title: '図を入れる作り物の記事',
    xPost: null,
    guide: '前の文章\n\n図の題\n\n後の文章',
  } as const
  const id = newArticleId()
  await addArticle(env.DB, { ...moved, id } as Article)

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'edit_guide',
    arguments: { id, before: '図の題', after: '![作り物の図](/images/made-up)\n\n図の題' },
  })

  // Assert
  expect(await response.text()).toContain(`https://tsumiki.example/articles/${id}`)
  expect(await findByUrl(moved.url)).toEqual(
    some({
      ...moved,
      id,
      guide: '前の文章\n\n![作り物の図](/images/made-up)\n\n図の題\n\n後の文章',
    }),
  )
})

test('ガイドに直す所が2つ以上あると、直さずに、前後の文章も含めるように答える', async () => {
  // Arrange
  const tokens = await connectAsOwner()
  const id = newArticleId()
  await addArticle(
    env.DB,
    createArticle(id, new Date(), {
      ...article,
      url: 'https://example.com/posts/same-words',
      title: '同じ文章がある記事',
      foundBy: 'Claude',
      guide: '同じ、同じ',
    }),
  )

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name: 'edit_guide',
    arguments: { id, before: '同じ', after: '違う' },
  })

  // Assert
  const text = await response.text()
  expect(text).toContain('前後の文章も含めて')
  expect(text).toContain('"isError":true')
})

test.each([
  ['空の感想', 'add_thoughts', { thoughts: ' \n', uses: '特になし' }],
  ['決めていない評価', 'rate_article', { rating: '普通' }],
  ['ない記事への感想', 'add_thoughts', { thoughts: '作り物の感想', uses: '特になし' }],
  ['ない記事への評価', 'rate_article', { rating: '合わなかった' }],
  ['ない記事のガイド', 'edit_guide', { before: '前', after: '後' }],
])('%sは、書かずに断る', async (_, name, written) => {
  // Arrange
  const tokens = await connectAsOwner()

  // Act
  const response = await callFromClaude(tokens.access_token, 'tools/call', {
    name,
    arguments: { id: crypto.randomUUID(), ...written },
  })

  // Assert
  expect(await response.text()).toContain('"isError":true')
})
