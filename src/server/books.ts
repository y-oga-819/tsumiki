import type {
  Book,
  BookProgress,
  BookReading,
  Chapter,
  FinishedBook,
  UnfinishedBook,
} from '../domain/book'
import type { BookId } from '../domain/book-id'
import type { ImageId } from '../domain/image-id'
import { AsyncOption, none, optionOf, some } from '../option'
import { appendThoughts } from './append-thoughts'
import { ALL } from './articles'

// 一覧で見せる本。長いガイド、感想、章は入れない
export type BookListItem = Pick<
  Book,
  'id' | 'title' | 'genre' | 'summary' | 'boughtAt' | 'boughtOn' | 'format' | 'addedAt' | 'cover'
> & {
  state: BookReading['state']
  rating: FinishedBook['rating']
  readOn: FinishedBook['readOn']
}

// 列の名前を、Bookの項目と同じにして読む
const LIST_COLUMNS = `
  id, title, genre, summary, bought_at AS boughtAt, bought_on AS boughtOn, format,
  added_at AS addedAt, cover, state, rating, read_on AS readOn`

// booksの表の1行。感想や評価の列に値があるのは、読んだ本だけ
type BookRow = Omit<Book, 'reading' | 'chapters'> & (UnfinishedBook | FinishedBook)

const toBookReading = (row: BookRow): BookReading =>
  row.state === '読んだ'
    ? { state: row.state, thoughts: row.thoughts, rating: row.rating, readOn: row.readOn }
    : { state: row.state }

const toBook = (row: BookRow, chapters: readonly Chapter[]): Book => ({
  id: row.id,
  title: row.title,
  genre: row.genre,
  summary: row.summary,
  url: row.url,
  guide: row.guide,
  boughtAt: row.boughtAt,
  boughtOn: row.boughtOn,
  format: row.format,
  contentsFrom: row.contentsFrom,
  addedAt: row.addedAt,
  cover: row.cover,
  reading: toBookReading(row),
  chapters,
})

// 読んだ本だけが持つ列。ほかの本では null にする
const finishedColumns = (reading: BookReading): (string | null)[] =>
  reading.state === '読んだ'
    ? [reading.thoughts, reading.rating, reading.readOn]
    : [null, null, null]

export type AddBookResult = { added: boolean; book: Book }

// 章を、目次の順に足す。本がないか、章がもうあれば、何もしない
const insertChapters = (
  db: D1Database,
  id: BookId,
  chapters: readonly Chapter[],
): D1PreparedStatement =>
  db
    .prepare(
      // json_each は、並びの1つずつを1行にする。key は0から始まる番号
      `INSERT INTO chapters (book_id, position, title, summary, thoughts, read_on, pages)
       SELECT ?1, key + 1, value ->> 'title', value ->> 'summary', value ->> 'thoughts',
         value ->> 'readOn', value ->> 'pages'
       FROM json_each(?2)
       WHERE EXISTS (SELECT 1 FROM books WHERE id = ?1)
         AND NOT EXISTS (SELECT 1 FROM chapters WHERE book_id = ?1)`,
    )
    .bind(id, JSON.stringify(chapters))

// 本と章を、まとめて足す。題名が同じ本がもうあれば、どちらも足さずに none
const insertBook = (db: D1Database, book: Book): AsyncOption<AddBookResult> =>
  AsyncOption.from(
    db
      // batch は、途中で失敗したら全部をなかったことにする。本だけが入って章がない、とはならない
      .batch([
        db
          .prepare(
            `INSERT INTO books (id, title, genre, summary, url, guide, bought_at, bought_on, format,
             contents_from, added_at, cover, state, thoughts, rating, read_on)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (title) DO NOTHING`,
          )
          .bind(
            book.id,
            book.title,
            book.genre,
            book.summary,
            book.url,
            book.guide,
            book.boughtAt,
            book.boughtOn,
            book.format,
            book.contentsFrom,
            book.addedAt,
            book.cover,
            book.reading.state,
            ...finishedColumns(book.reading),
          ),
        insertChapters(db, book.id, book.chapters),
      ])
      .then(([inserted]) => (inserted?.meta.changes ? some({ added: true, book }) : none)),
  )

const readChapters = (db: D1Database, id: BookId): Promise<Chapter[]> =>
  db
    .prepare(
      `SELECT title, summary, thoughts, read_on AS readOn, pages
       FROM chapters WHERE book_id = ? ORDER BY position`,
    )
    .bind(id)
    .all<Chapter>()
    .then((found) => found.results)

const findBookBy = (db: D1Database, column: 'id' | 'title', value: string): AsyncOption<Book> =>
  AsyncOption.from(
    db
      .prepare(
        `SELECT ${LIST_COLUMNS}, url, guide, contents_from AS contentsFrom, thoughts
         FROM books WHERE ${column} = ?`,
      )
      .bind(value)
      .first<BookRow>()
      .then(optionOf),
  ).asyncMap((row) => readChapters(db, row.id).then((chapters) => toBook(row, chapters)))

export const findBook = (db: D1Database, id: BookId): AsyncOption<Book> => findBookBy(db, 'id', id)

// 本を足す。もうあれば、書き換えずに前の1冊を返す。その間に前の1冊が消えていたら、もう1度足す
export const addBook = (db: D1Database, book: Book): Promise<AddBookResult> =>
  insertBook(db, book)
    .orElse(() =>
      findBookBy(db, 'title', book.title).map((before) => ({
        added: false,
        book: before,
      })),
    )
    .unwrapOrElse(() => addBook(db, book))

// 目次がまだない本に、章を足す。章がもうあれば、書き換えずに今の本を返す。本がなければ none
export const addChapters = (
  db: D1Database,
  id: BookId,
  chapters: readonly Chapter[],
  contentsFrom: string | null,
): AsyncOption<AddBookResult> =>
  AsyncOption.from(
    db
      .batch([
        // 章を足したあとだと、章がなかった本かどうかが分からなくなるので、目次の出典を先に書く
        db
          .prepare(
            `UPDATE books SET contents_from = ?2
           WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM chapters WHERE book_id = ?1)`,
          )
          .bind(id, contentsFrom),
        insertChapters(db, id, chapters),
      ])
      .then(([, inserted]) =>
        findBook(db, id).map((book) => ({
          added: Boolean(inserted?.meta.changes),
          book,
        })),
      ),
  )

// 読み終えた本の、全体の感想と読了日を書いて「読んだ」にする。null の項目は、前のまま変えない。本がなければ none
export const addBookThoughts = (
  db: D1Database,
  id: BookId,
  written: Pick<FinishedBook, 'thoughts' | 'readOn'>,
): AsyncOption<BookListItem & Pick<FinishedBook, 'thoughts'>> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE books SET
         thoughts = ${appendThoughts('?2')},
         read_on = coalesce(?3, read_on),
         state = '読んだ'
       WHERE id = ?1
       RETURNING ${LIST_COLUMNS}, thoughts`,
      )
      .bind(id, written.thoughts, written.readOn)
      .first<BookListItem & Pick<FinishedBook, 'thoughts'>>()
      .then(optionOf),
  )

// 読んだ本に評価を付ける。本がないか、まだ読み終えていなければ none
export const rateBook = (
  db: D1Database,
  id: BookId,
  rating: NonNullable<FinishedBook['rating']>,
): AsyncOption<BookListItem> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE books SET rating = ?2 WHERE id = ?1 AND state = '読んだ' RETURNING ${LIST_COLUMNS}`,
      )
      .bind(id, rating)
      .first<BookListItem>()
      .then(optionOf),
  )

// まだ読み終えていない本の状態を変える。本がないか、もう読んだ本なら none
// 読んだ本を戻すと、感想、評価、読了日を持てなくなって消えるので、戻さない
export const changeBookState = (
  db: D1Database,
  id: BookId,
  state: UnfinishedBook['state'],
): AsyncOption<BookListItem> =>
  AsyncOption.from(
    db
      .prepare(
        `UPDATE books SET state = ?2 WHERE id = ?1 AND state <> '読んだ' RETURNING ${LIST_COLUMNS}`,
      )
      .bind(id, state)
      .first<BookListItem>()
      .then(optionOf),
  )

// 本に書影を付ける。前の書影があれば、置き換わる。本がなければ none
export const setBookCover = (
  db: D1Database,
  id: BookId,
  cover: ImageId,
): AsyncOption<BookListItem> =>
  AsyncOption.from(
    db
      .prepare(`UPDATE books SET cover = ?2 WHERE id = ?1 RETURNING ${LIST_COLUMNS}`)
      .bind(id, cover)
      .first<BookListItem>()
      .then(optionOf),
  )

// 足したのが新しい順に読む。同時に足した本は、買ったのが新しい順に並べる
export const listBooks = (
  db: D1Database,
  state: BookReading['state'] | typeof ALL,
  limit: number,
): Promise<{ books: BookListItem[]; hasMore: boolean }> =>
  db
    .prepare(
      `SELECT ${LIST_COLUMNS} FROM books
       WHERE ?1 = '${ALL}' OR state = ?1
       ORDER BY added_at DESC, bought_on DESC, title
       LIMIT ?2`,
    )
    // 続きがあるかを知るために、1冊多く読む
    .bind(state, limit + 1)
    .all<BookListItem>()
    .then((found) => ({
      books: found.results.slice(0, limit),
      hasMore: found.results.length > limit,
    }))

// 足したのが新しい順に、本ごとに、どこまで読んだかを読む
export const listBookProgress = (
  db: D1Database,
  state: BookReading['state'],
  limit: number,
): Promise<BookProgress[]> =>
  db
    .prepare(
      // 読み終えた章だけに、読み終えた日(read_on)がある。count は、NULL の行を数えない
      `SELECT books.id, books.title, books.cover,
         count(chapters.position) AS chapters, count(chapters.read_on) AS finishedChapters
       FROM books LEFT JOIN chapters ON chapters.book_id = books.id
       WHERE books.state = ?1
       GROUP BY books.id
       ORDER BY books.added_at DESC, books.bought_on DESC, books.title
       LIMIT ?2`,
    )
    .bind(state, limit)
    .all<BookProgress>()
    .then((found) => found.results)
