import { expect, test } from 'vitest'
import { menu } from '../../src/view/menu'

const ALL_BUTTONS = /<a\s[^>]*>.*?<\/a\s*>/gs

test('記事、本、ホーム、日記、タスクの順に並べる', () => {
  // Act
  const shown = menu('/').html

  // Assert
  expect(shown.match(ALL_BUTTONS)?.map((button) => button.replace(/<[^>]*>/g, ''))).toEqual([
    '記事',
    '本',
    'ホーム',
    '日記',
    'タスク',
  ])
})

test.each([
  ['/', 'ホーム'],
  ['/articles', '記事'],
  ['/articles/finished', '記事'],
  ['/books/278f13cd-d73f-48d6-bf2c-138fd9b87b6d', '本'],
  ['/journal/daily/2027-01-01', '日記'],
  ['/tasks/mac', 'タスク'],
  // 「まとめ」は、ホームから開く
  ['/digests', 'ホーム'],
])('%s を開いているとき、「%s」にだけ印を付ける', (pathname, expected) => {
  // Act
  const shown = menu(pathname).html

  // Assert
  const marked = shown.match(ALL_BUTTONS)?.filter((button) => button.includes('aria-current'))
  expect(marked?.map((button) => button.replace(/<[^>]*>/g, ''))).toEqual([expected])
})
