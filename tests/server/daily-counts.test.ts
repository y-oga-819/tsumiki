import { env } from 'cloudflare:workers'
import { beforeAll, expect, test } from 'vitest'
import type { Article, Day } from '../../src/domain/article'
import { newArticleId } from '../../src/domain/article-id'
import { newTaskId } from '../../src/domain/task-id'
import { addArticle } from '../../src/server/articles'
import { countByDay } from '../../src/server/daily-counts'
import { addTask } from '../../src/server/tasks'

const addArticleAt = (title: string, addedAt: string, reading: Article['reading']) =>
  addArticle(env.DB, {
    id: newArticleId(),
    url: `https://example.com/${title}`,
    title,
    genre: null,
    foundBy: '自分',
    summary: '作り物の概要',
    guide: '作り物のガイド',
    addedAt,
    xPost: null,
    reading,
  })

const finishedOn = (readOn: Day): Article['reading'] => ({
  state: '読んだ',
  thoughts: '作り物の感想',
  uses: '作り物の場面',
  rating: null,
  readOn,
  wantsReread: false,
})

const addTaskAt = (title: string, addedAt: string, finishedAt: string | null) =>
  addTask(env.DB, {
    id: newTaskId(),
    title,
    memo: null,
    body: null,
    dueOn: null,
    needsMac: false,
    addedAt,
    finishedAt,
  })

beforeAll(async () => {
  // 日本では、1月1日 23:59 と、1月2日 0:00
  await addArticleAt('元日の最後', '2027-01-01T14:59:00.000Z', { state: 'あとで読む' })
  await addArticleAt('2日の最初', '2027-01-01T15:00:00.000Z', finishedOn('2027-01-02'))
  await addArticleAt('前から', '2026-12-01T00:00:00.000Z', finishedOn('2027-01-02'))

  await addTaskAt('残っている', '2026-12-30T00:00:00.000Z', null)
  await addTaskAt('2日に終わった', '2027-01-01T00:00:00.000Z', '2027-01-02T03:00:00.000Z')
  await addTaskAt('2日に足した', '2027-01-02T03:00:00.000Z', null)
})

test('日ごとに、足した記事、読んだ記事、残っていたタスク、終わらせたタスクを数える', async () => {
  // Act
  const counts = await countByDay(env.DB, '2027-01-02', 3)

  // Assert
  expect(counts).toEqual([
    { day: '2026-12-31', addedArticles: 0, finishedArticles: 0, openTasks: 1, finishedTasks: 0 },
    { day: '2027-01-01', addedArticles: 1, finishedArticles: 0, openTasks: 2, finishedTasks: 0 },
    { day: '2027-01-02', addedArticles: 1, finishedArticles: 2, openTasks: 2, finishedTasks: 1 },
  ])
})
