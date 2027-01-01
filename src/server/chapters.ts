import type { Chapter } from '../domain/book'
import type { BookId } from '../domain/book-id'
import { AsyncOption, optionOf } from '../option'
import { appendThoughts } from './append-thoughts'

// 章を1つに決めるもの。番号だけだと、「はじめに」を数えるかで、となりの章に書くことがある。
// 題名だけだと、部ごとに「まとめ」がある本で決まらない。両方が合う章だけに書く
export type ChapterPlace = Pick<Chapter, 'title'> & {
  // 目次の何番目か。1から始まる
  position: number
}

// 章を読んで残すもの。null の項目は、前のまま変えない
export type ChapterNotes = Pick<Chapter, 'thoughts' | 'readOn' | 'pages'>

// 章の感想、読み終えた日、ページを書き、本を「読んでいる」にする。読んだ本は「読んだ」のまま変えない
// 番号と題名の両方が合う章がなければ、何も書かずに none。返す id は、本の識別子
export const addChapterThoughts = (
  db: D1Database,
  id: BookId,
  written: ChapterNotes & { chapter: ChapterPlace },
): AsyncOption<{ id: BookId; chapter: ChapterPlace & ChapterNotes }> =>
  AsyncOption.from(
    db
      .batch<ChapterPlace & ChapterNotes>([
        db
          .prepare(
            `UPDATE chapters SET
               thoughts = ${appendThoughts('?4')},
               read_on = coalesce(?5, read_on),
               pages = coalesce(?6, pages)
             WHERE book_id = ?1 AND position = ?2 AND title = ?3
             RETURNING position, title, thoughts, read_on AS readOn, pages`,
          )
          .bind(
            id,
            written.chapter.position,
            written.chapter.title,
            written.thoughts,
            written.readOn,
            written.pages,
          ),
        db
          .prepare(
            `UPDATE books SET state = '読んでいる'
             WHERE id = ?1 AND state IN ('あとで読む', '見送り')
               AND EXISTS (SELECT 1 FROM chapters WHERE book_id = ?1 AND position = ?2 AND title = ?3)`,
          )
          .bind(id, written.chapter.position, written.chapter.title),
      ])
      .then(([updated]) => optionOf(updated?.results[0])),
  ).map((chapter) => ({ id, chapter }))

// 章の要約を書く。本人の言葉ではなく、Claudeが作り直すものなので、前の要約は置き換える
// 番号と題名の両方が合う章がなければ、何も書かずに none。返す id は、本の識別子
export const writeChapterSummary = (
  db: D1Database,
  id: BookId,
  written: { chapter: ChapterPlace; summary: string },
): AsyncOption<{ id: BookId; chapter: ChapterPlace & { summary: string } }> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE chapters SET summary = ?4
         WHERE book_id = ?1 AND position = ?2 AND title = ?3
         RETURNING position, title, summary`,
      )
      .bind(id, written.chapter.position, written.chapter.title, written.summary)
      .first<ChapterPlace & { summary: string }>()
      .then(optionOf),
  ).map((chapter) => ({ id, chapter }))
