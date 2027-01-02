import { env, exports } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { newArticleId } from '../../src/domain/article-id'
import { createArticle } from '../../src/domain/article'
import { addArticle } from '../../src/server/articles'
import type { Book } from '../../src/domain/book'
import { type BookId, newBookId } from '../../src/domain/book-id'
import { addBook } from '../../src/server/books'
import { createDigest } from '../../src/domain/digest'
import { newDigestId } from '../../src/domain/digest-id'
import { addDays, dayInJapan } from '../../src/domain/day'
import { addDigest } from '../../src/server/digests'
import { addJournalEntry } from '../../src/server/journal'
import { newTaskId } from '../../src/domain/task-id'
import { addTask } from '../../src/server/tasks'
import { isOwner, ownerCookie } from '../../src/server/owner'
import { comeBackFromGitHub, openBrowser, standInForOthers } from './claude'

const DAY = 24 * 60 * 60 * 1000

test('ログインしていない人が画面を開くと、GitHubのログインへ送る', async () => {
  // Act
  const response = await openBrowser()('/')

  // Assert
  expect(response.headers.get('location')).toMatch('https://github.com/login/oauth/authorize?')
})

test('本人がGitHubでログインすると、開こうとしていた画面が開く', async () => {
  // Arrange
  standInForOthers(env.OWNER_GITHUB_ID)
  const browser = openBrowser()
  const back = await comeBackFromGitHub(browser, await browser('/?from=home'))

  // Act
  const response = await browser(back.headers.get('location') ?? '')

  // Assert
  expect(back.headers.get('location')).toBe('/?from=home')
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('あとで読む')
})

test('本人ではない人がGitHubでログインしても、画面は開かない', async () => {
  // Arrange
  standInForOthers('1')
  const browser = openBrowser()
  await comeBackFromGitHub(browser, await browser('/'))

  // Act
  const response = await browser('/')

  // Assert
  expect(response.status).toBe(302)
})

test('画面を開くと、そこから90日使えるように、ログインが延びる', async () => {
  // Arrange
  const loggedIn80DaysAgo = await ownerCookie(env, new Date(Date.now() - 80 * DAY))

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/', {
    headers: { cookie: loggedIn80DaysAgo },
  })

  // Assert
  const renewed = new Request('https://tsumiki.example/', {
    headers: { cookie: response.headers.get('set-cookie') ?? '' },
  })
  expect(await isOwner(renewed, env, new Date(Date.now() + 89 * DAY))).toBe(true)
})

test.each([
  ['/', true],
  ['/articles', true],
  ['/articles/later', true],
  ['/articles/finished', false],
  ['/articles/x', false],
])('あとで読む記事があるとき、%s に出るかは %s', async (path, expected) => {
  // Arrange
  await addArticle(
    env.DB,
    createArticle(newArticleId(), new Date(), {
      url: 'https://example.com/posts/on-screen',
      title: '画面に出す記事',
      genre: null,
      foundBy: '自分',
      summary: '作り物の概要',
      guide: '作り物のガイド',
    }),
  )

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example${path}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect((await response.text()).includes('画面に出す記事')).toBe(expected)
})

test.each([
  ['最初は、いちばん新しい1本', '', 'ホームの記事二'],
  ['矢印を押したあとは、次の1本', '?self=1', 'ホームの記事一'],
])('ホームの読む記事: %s', async (_, search, expected) => {
  // Arrange
  await Promise.all(
    ['ホームの記事一', 'ホームの記事二'].map((title, index) =>
      addArticle(
        env.DB,
        // ほかのテストで足した記事より、新しくする
        createArticle(newArticleId(), new Date(Date.now() + (index + 1) * DAY), {
          url: `https://example.com/posts/home-${index}`,
          title,
          genre: null,
          foundBy: '自分',
          summary: '作り物の概要',
          guide: '作り物のガイド',
        }),
      ),
    ),
  )

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/${search}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect((await response.text()).match(/ホームの記事./g)).toEqual([expected])
})

test.each(['/articles/no-such-id', '/digests', '/tasks'])(
  '%s を開いても、下のメニューが出る',
  async (path) => {
    // Act
    const response = await exports.default.fetch(`https://tsumiki.example${path}`, {
      headers: { cookie: await ownerCookie(env, new Date()) },
    })

    // Assert
    expect(await response.text()).toContain('<nav class="menu"')
  },
)

test.each([
  ['', 50],
  ['?shown=100', 52],
  // 読めない数は、書いていないのと同じにする
  ['?shown=1', 50],
  ['?shown=-1', 50],
  ['?shown=all', 50],
])('52本あるとき、/articles/finished%s に並ぶのは%d本', async (query, expected) => {
  // Arrange
  // 2回目からは同じURLなので足されず、52本のまま
  await Promise.all(
    Array.from({ length: 52 }, (_, index) =>
      addArticle(env.DB, {
        ...createArticle(newArticleId(), new Date(), {
          url: `https://example.com/posts/finished-${index}`,
          title: `読んだ記事${index}`,
          genre: null,
          foundBy: '自分',
          summary: '作り物の概要',
          guide: '作り物のガイド',
        }),
        reading: {
          state: '読んだ',
          thoughts: '作り物の感想',
          uses: '作り物の場面',
          rating: null,
          readOn: '2027-01-01',
          wantsReread: false,
        },
      }),
    ),
  )

  // Act
  const response = await exports.default.fetch(
    `https://tsumiki.example/articles/finished${query}`,
    { headers: { cookie: await ownerCookie(env, new Date()) } },
  )

  // Assert
  expect((await response.text()).match(/<li id=/g)).toHaveLength(expected)
})

test.each([
  ['まだ読んでいない', { state: 'あとで読む' }, ['/articles', '/articles/later', '/articles/x']],
  [
    '感想を書いた',
    {
      state: '読んだ',
      thoughts: '作り物の感想',
      uses: '作り物の場面',
      rating: null,
      readOn: '2027-01-01',
      wantsReread: false,
    },
    ['/articles', '/articles/finished'],
  ],
] as const)(
  'Xで紹介した記事のうち、%sものは、決めた一覧にだけ並ぶ',
  async (_, reading, expected) => {
    // Arrange
    const title = `Xの記事 ${crypto.randomUUID()}`
    await addArticle(env.DB, {
      ...createArticle(newArticleId(), new Date(), {
        url: `https://example.com/${crypto.randomUUID()}`,
        title,
        genre: null,
        foundBy: '自分',
        summary: '作り物の概要',
        guide: '作り物のガイド',
      }),
      xPost: { postedOn: '2026-03-05', comment: null },
      reading,
    })
    const cookie = await ownerCookie(env, new Date())

    // Act
    const shown = await Promise.all(
      ['/articles', '/articles/later', '/articles/finished', '/articles/x'].map((path) =>
        exports.default
          .fetch(`https://tsumiki.example${path}`, { headers: { cookie } })
          .then((response) => response.text())
          .then((text) => (text.includes(title) ? path : null)),
      ),
    )

    // Assert
    expect(shown.filter((path) => path !== null)).toEqual(expected)
  },
)

test('一覧の記事を開くと、ガイドを読める', async () => {
  // Arrange
  const article = createArticle(newArticleId(), new Date(), {
    url: 'https://example.com/posts/to-open',
    title: '開く記事',
    genre: null,
    foundBy: '自分',
    summary: '作り物の概要',
    guide: '開いて読むガイド',
  })
  await addArticle(env.DB, article)

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/articles/${article.id}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('開いて読むガイド')
  expect(response.headers.get('content-security-policy')).toContain("default-src 'none'")
  // 記事に紛れ込んだスクリプトは、HTMLの中に書いたものも、ほかのサイトのものも動かない
  expect(response.headers.get('content-security-policy')).toContain("; script-src 'self';")
})

test.each([
  ['本人には、ないと答える', true, 404],
  ['ほかの人には、あるかどうかを教えず、ログインへ送る', false, 302],
])('ない記事を開くと、%s', async (_, asOwner, expected) => {
  // Act
  const response = await exports.default.fetch('https://tsumiki.example/articles/no-such-id', {
    headers: asOwner ? { cookie: await ownerCookie(env, new Date()) } : {},
    redirect: 'manual',
  })

  // Assert
  expect(response.status).toBe(expected)
})

test.each([
  ['日記', '/journal/daily/2027-01-03', '作り物の日記の本文'],
  ['週報', '/journal/weekly/2027-01-03', '作り物の週報の本文'],
] as const)('同じ日付の日記と週報があっても、%sを読める', async (kind, path, body) => {
  // Arrange
  await addJournalEntry(env.DB, {
    kind,
    day: '2027-01-03',
    title: '作り物の題名',
    headline: '作り物のひとこと',
    body,
    writtenAt: '2027-01-03T12:17:00.000Z',
  })

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example${path}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toContain(body)
})

test.each([
  ['本人には、ないと答える', true, 404],
  ['ほかの人には、あるかどうかを教えず、ログインへ送る', false, 302],
])('ない日記を開くと、%s', async (_, asOwner, expected) => {
  // Act
  const response = await exports.default.fetch('https://tsumiki.example/journal/daily/2020-01-01', {
    headers: asOwner ? { cookie: await ownerCookie(env, new Date()) } : {},
    redirect: 'manual',
  })

  // Assert
  expect(response.status).toBe(expected)
})

test.each([
  ['/journal', ['月曜日の日記', 'その週の週報', '土曜日の日記']],
  ['/journal/daily', ['月曜日の日記', '土曜日の日記']],
  ['/journal/weekly', ['その週の週報']],
])('%s を開くと、%j が日付の新しい順に並ぶ', async (path, titles) => {
  // Arrange
  const entry = {
    headline: '作り物のひとこと',
    body: '作り物の本文',
    writtenAt: '2027-01-10T00:00:00Z',
  }
  await addJournalEntry(env.DB, {
    ...entry,
    kind: '日記',
    day: '2027-01-09',
    title: '土曜日の日記',
  })
  await addJournalEntry(env.DB, {
    ...entry,
    kind: '日記',
    day: '2027-01-11',
    title: '月曜日の日記',
  })
  await addJournalEntry(env.DB, {
    ...entry,
    kind: '週報',
    day: '2027-01-10',
    title: 'その週の週報',
  })

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example${path}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect((await response.text()).match(/月曜日の日記|その週の週報|土曜日の日記/g)).toEqual(titles)
})

test('本人は、まとめを開いて読める', async () => {
  // Arrange
  const id = newDigestId()
  await addDigest(
    env.DB,
    createDigest(id, new Date(), {
      title: '画面で読むまとめ',
      genre: null,
      summary: '作り物の概要',
      body: '作り物のまとめの本文',
      claudePage: null,
    }),
  )

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/digests/${id}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('作り物のまとめの本文')
})

test.each([
  ['本人には、ないと答える', true, 404],
  ['ほかの人には、あるかどうかを教えず、ログインへ送る', false, 302],
])('ないまとめを開くと、%s', async (_, asOwner, expected) => {
  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/digests/${newDigestId()}`, {
    headers: asOwner ? { cookie: await ownerCookie(env, new Date()) } : {},
    redirect: 'manual',
  })

  // Assert
  expect(response.status).toBe(expected)
})

test('まとめの一覧を開くと、足したまとめが並ぶ', async () => {
  // Arrange
  await addDigest(
    env.DB,
    createDigest(newDigestId(), new Date(), {
      title: '一覧に並ぶまとめ',
      genre: '開発',
      summary: '作り物の概要',
      body: '作り物の本文',
      claudePage: null,
    }),
  )

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/digests', {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(await response.text()).toContain('一覧に並ぶまとめ')
})

const madeUpBook = (id: BookId, title: string): Book => ({
  id,
  title,
  genre: '開発',
  summary: null,
  url: null,
  guide: null,
  boughtAt: null,
  boughtOn: null,
  format: null,
  contentsFrom: null,
  addedAt: '2026-12-30T00:00:00.000Z',
  cover: null,
  reading: { state: '読んでいる' },
  chapters: [{ title: '第1章', summary: null, thoughts: '章の感想', readOn: null, pages: null }],
})

test('本人は、本を開いて、章の感想まで読める', async () => {
  // Arrange
  const bookId = newBookId()
  await addBook(env.DB, madeUpBook(bookId, '画面で読む本'))

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/books/${bookId}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('章の感想')
})

test.each([
  ['本人には、ないと答える', true, 404],
  ['ほかの人には、あるかどうかを教えず、ログインへ送る', false, 302],
])('ない本を開くと、%s', async (_, asOwner, expected) => {
  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/books/${newBookId()}`, {
    headers: asOwner ? { cookie: await ownerCookie(env, new Date()) } : {},
    redirect: 'manual',
  })

  // Assert
  expect(response.status).toBe(expected)
})

test.each([
  ['/books', true],
  ['/books/reading', true],
  ['/books/later', false],
  ['/books/finished', false],
])('読んでいる本があるとき、%s に出るかは %s', async (path, expected) => {
  // Arrange
  await addBook(env.DB, madeUpBook(newBookId(), '一覧に並ぶ本'))

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example${path}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect((await response.text()).includes('一覧に並ぶ本')).toBe(expected)
})

test.each([
  ['/tasks', ['Macでするタスク', 'iPhoneでするタスク']],
  ['/tasks/mac', ['Macでするタスク']],
  ['/tasks/finished', ['終わらせたタスク']],
])('%s を開くと、%j が並ぶ', async (path, titles) => {
  // Arrange
  const task = { memo: null, body: null, dueOn: null, needsMac: false, finishedAt: null }
  await addTask(env.DB, {
    ...task,
    id: newTaskId(),
    title: 'iPhoneでするタスク',
    addedAt: '2026-12-01T00:00:00.000Z',
  })
  await addTask(env.DB, {
    ...task,
    id: newTaskId(),
    title: 'Macでするタスク',
    needsMac: true,
    addedAt: '2026-12-02T00:00:00.000Z',
  })
  await addTask(env.DB, {
    ...task,
    id: newTaskId(),
    title: '終わらせたタスク',
    addedAt: '2026-12-03T00:00:00.000Z',
    finishedAt: '2026-12-31T00:00:00.000Z',
  })

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example${path}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  // 終わらせたタスクは、同じ題名でも3つ入るので、重なりを除いて見る
  const shown = [...(await response.text()).matchAll(/<h2>(.+)<\/h2>/g)].map((found) => found[1])
  expect([...new Set(shown)]).toEqual(titles)
})

test('本人は、タスクを開いて、本文を読める', async () => {
  // Arrange
  const id = newTaskId()
  await addTask(env.DB, {
    id,
    title: '開いて読むタスク',
    memo: null,
    body: '作り物の長い手順',
    dueOn: null,
    needsMac: false,
    addedAt: '2026-12-01T00:00:00.000Z',
    finishedAt: null,
  })

  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/tasks/${id}`, {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('作り物の長い手順')
})

test.each([
  ['本人には、ないと答える', true, 404],
  ['ほかの人には、あるかどうかを教えず、ログインへ送る', false, 302],
])('ないタスクを開くと、%s', async (_, asOwner, expected) => {
  // Act
  const response = await exports.default.fetch(`https://tsumiki.example/tasks/${newTaskId()}`, {
    headers: asOwner ? { cookie: await ownerCookie(env, new Date()) } : {},
    redirect: 'manual',
  })

  // Assert
  expect(response.status).toBe(expected)
})

test('ホームに、今日足した記事の数を出す', async () => {
  // Arrange
  const today = new Date()
  await addArticle(
    env.DB,
    createArticle(newArticleId(), today, {
      url: 'https://example.com/posts/added-today',
      title: '今日足した記事',
      genre: null,
      foundBy: '自分',
      summary: '作り物の概要',
      guide: '作り物のガイド',
    }),
  )

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/', {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect(await response.text()).toMatch(/登録 [1-9]\d*本/)
})

test('ホームに、期限が近いタスクを、近い順に2つまで出す', async () => {
  // Arrange
  const today = dayInJapan(new Date())
  await Promise.all(
    ['期限1番目', '期限2番目', '期限3番目'].map((title, index) =>
      addTask(env.DB, {
        id: newTaskId(),
        title,
        memo: null,
        body: null,
        dueOn: addDays(today, index),
        needsMac: false,
        addedAt: new Date().toISOString(),
        finishedAt: null,
      }),
    ),
  )

  // Act
  const response = await exports.default.fetch('https://tsumiki.example/', {
    headers: { cookie: await ownerCookie(env, new Date()) },
  })

  // Assert
  expect((await response.text()).match(/期限\d番目/g)).toEqual(['期限1番目', '期限2番目'])
})
