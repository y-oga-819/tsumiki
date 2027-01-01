import type { McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { type Day, GENRES, RATINGS } from '../domain/article'
import { type Book, BOOK_FORMATS, BOOK_STATES, createBook, createChapter } from '../domain/book'
import { newBookId, toBookId } from '../domain/book-id'
import { imageIdIn } from '../domain/image-id'
import { answer, refuse } from './answer'
import { ALL } from './articles'
import {
  addBook,
  addBookThoughts,
  addChapters,
  changeBookState,
  findBook,
  listBooks,
  rateBook,
  setBookCover,
} from './books'

export const TEXT = z.string().trim().min(1)

// 本人の言葉。前後の空白も、渡されたまま残す
export const AS_WRITTEN = z.string().regex(/\S/)

// 暦にない日付は z.iso.date() が断るので、通ったものは Day として受け取る
export const DAY = z.iso.date() as z.ZodType<Day>

// 本を入れるときに、Claudeが渡す文章
const WRITTEN = {
  title: TEXT.describe('本の題名。変えない'),
  genre: z.enum(GENRES).nullable().describe('ジャンル。決められなければ null'),
  summary: TEXT.nullable().describe('1、2文の概要。著者も書く。なければ null'),
  url: z
    .url({ protocol: /^https?$/ })
    .nullable()
    .describe('本を紹介しているページのURL'),
  guide: TEXT.nullable().describe('読む前のガイド。Markdownで書く。なければ null'),
  boughtAt: TEXT.nullable().describe('買った所。店か、即売会の回。例: 技術書典21、SEshop、Kindle'),
  boughtOn: DAY.nullable().describe('買った日'),
  format: z.enum(BOOK_FORMATS).nullable().describe('紙か電子か'),
  contentsFrom: TEXT.nullable().describe('目次の出典。Markdownで書ける'),
}

export const CHAPTER_SUMMARY = TEXT.describe(
  '章の要約。Markdownで書く。画像は、prepare_image_uploads で送ってから ![説明](/images/識別子) と書き、2枚以上なら空行で区切る',
)

const NEW_CHAPTER = {
  title: TEXT.describe('章の題名。「第1章」も含める'),
  summary: CHAPTER_SUMMARY.nullable().default(null),
}

const CHAPTER = z.object({
  ...NEW_CHAPTER,
  thoughts: AS_WRITTEN.nullable()
    .default(null)
    .describe('章を読んだ本人の感想。一字も変えずに渡す'),
  readOn: DAY.nullable().default(null).describe('章を読み終えた日'),
  pages: TEXT.nullable().default(null).describe('読んだページ。例: 39〜48'),
})

const UNFINISHED = z.enum(BOOK_STATES).exclude(['読んだ'])

// 本全体の感想や評価を持てるのは、読んだ本だけ
const READING = z.discriminatedUnion('state', [
  z.object({ state: UNFINISHED }),
  z.object({
    state: z.literal('読んだ'),
    thoughts: AS_WRITTEN.nullable().describe('本全体の感想。本人の言葉を、一字も変えずに渡す'),
    rating: z.enum(RATINGS).nullable().describe('評価。付いていなければ null'),
    readOn: DAY.nullable().describe('読了日。分からなければ null'),
  }),
])

export const BOOK_ID = z.uuid().describe('list_books や add_book が返した id')

// 本に、画面で開くURLを付ける。会話で話すときに、リンクにできる
export const withPage =
  (site: string) =>
  <T extends Pick<Book, 'id'>>(book: T): { page: string } & T => ({
    page: `${site}/books/${book.id}`,
    ...book,
  })

// 本を読み書きするツールを、コネクタに足す
export const registerBookTools = (connector: McpServer, site: string): void => {
  // registerTool は、渡した connector を書き換える形しかないので、つながずに順に呼ぶ
  connector.registerTool(
    'add_book',
    {
      title: '本を足す',
      description:
        '本を1冊、目次の章ごと足す。先に list_books で、同じ本がないかを見る。題名、概要、紹介のURL、目次は、本を紹介しているページで調べる。買った所、買った日、紙か電子か、状態は、会話に出ていなければ、本人に1回でまとめて聞き、答えがないものは空のままにして足す。書影は、足したあとに set_book_cover で付ける。題名が同じ本がもうあれば足さず、added: false と前の本を返す。page は、本人が画面で読むURL。',
      inputSchema: z.object({
        ...WRITTEN,
        state: UNFINISHED.default('あとで読む').describe(
          '本の状態。もう読み終えた本は「読んでいる」で足し、続けて add_book_thoughts で「読んだ」にする',
        ),
        chapters: z
          .array(z.object(NEW_CHAPTER))
          .describe('目次の順。「はじめに」や付録も入れる。目次が分からなければ空にする'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      addBook(env.DB, createBook(newBookId(), new Date(), written)).then((result) =>
        answer({ ...result, book: withPage(site)(result.book) }),
      ),
  )

  connector.registerTool(
    'add_chapters',
    {
      title: '目次を足す',
      description:
        '目次がまだない本に、章をまとめて足す。買ったときには目次が分からなかった本を、読み始めるときに使う。章がもう1つでもあれば足さず、added: false と今の本を返す。',
      inputSchema: z.object({
        id: BOOK_ID,
        contentsFrom: WRITTEN.contentsFrom,
        chapters: z
          .array(z.object(NEW_CHAPTER))
          .min(1)
          .describe('目次の順に、全部の章。「はじめに」や付録も入れる'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      toBookId(written.id)
        .asyncAndThen((id) =>
          addChapters(env.DB, id, written.chapters.map(createChapter), written.contentsFrom),
        )
        .map((result) => answer({ ...result, book: withPage(site)(result.book) }))
        .unwrapOrElse(() => refuse(`${written.id} の本はありません`)),
  )

  connector.registerTool(
    'add_book_thoughts',
    {
      title: '本の全体の感想を書く',
      description:
        '1冊を読み終えた本人の感想と読了日を書き、「読んだ」にする。感想がまだなくても、読み終えたことだけを書ける。前の感想があれば、消さずに下に足す。null を渡した項目は、前のまま変わらない。書いたあとの本を、ガイドと章を除いて返すので、本人の言葉が変わっていないかを確かめる。章の感想は add_chapter_thoughts で書き、評価は rate_book で付ける。',
      inputSchema: z.object({
        id: BOOK_ID,
        thoughts: AS_WRITTEN.nullable().describe(
          '今届いた分の、本全体の感想。本人の言葉を、一字も変えずに渡す。前に書いた分は含めない。感想がなければ null',
        ),
        readOn: DAY.nullable().describe('1冊を読み終えた日(日本の日付)。いつか分からなければ null'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      toBookId(written.id)
        .asyncAndThen((id) => addBookThoughts(env.DB, id, written))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() => refuse(`${written.id} の本はありません`)),
  )

  connector.registerTool(
    'rate_book',
    {
      title: '本に評価を付ける',
      description:
        '読んだ本に、本人が選んだ評価を付ける。前の評価があれば置き換わる。まだ読み終えていない本には付けられない。',
      inputSchema: z.object({
        id: BOOK_ID,
        rating: z.enum(RATINGS).describe('本人が選んだもの。Claudeが推測で決めない'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toBookId(asked.id)
        .asyncAndThen((id) => rateBook(env.DB, id, asked.rating))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() => refuse(`${asked.id} の、読み終えた本はありません`)),
  )

  connector.registerTool(
    'change_book_state',
    {
      title: '本の状態を変える',
      description:
        'まだ読み終えていない本を、「あとで読む」「読んでいる」「見送り」のどれかにする。本人が、読み始めた、読むのをやめた、と言ったときに使う。章の感想を書くと、自動で「読んでいる」になるので、そのときは呼ばなくてよい。「読んだ」にするのは add_book_thoughts。読んだ本は、感想と評価を残すために、ほかの状態に戻せない。',
      inputSchema: z.object({ id: BOOK_ID, state: UNFINISHED.describe('変えたあとの状態') }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toBookId(asked.id)
        .asyncAndThen((id) => changeBookState(env.DB, id, asked.state))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() =>
          refuse(
            `${asked.id} の、まだ読み終えていない本はありません。読んだ本は、ほかの状態に戻せません`,
          ),
        ),
  )

  connector.registerTool(
    'set_book_cover',
    {
      title: '本に書影を付ける',
      description:
        '本に、書影(表紙の画像)を付ける。先に prepare_image_uploads で画像を送り、送り終えてから、そのときの image を cover に渡す。画像は表紙だけに切り抜き、幅400px前後のJPEGに縮めて送る。表紙は、本を紹介しているページか、本人の本から取る。機械での取得や利用を断っているサイトからは取らず、見つからなければ付けない。前の書影があれば、置き換わる。',
      inputSchema: z.object({
        id: BOOK_ID,
        cover: z
          .string()
          .describe('prepare_image_uploads が返した image。例: /images/ のあとに識別子'),
      }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toBookId(asked.id)
        .okOr('本がない')
        .andThen((id) =>
          imageIdIn(asked.cover)
            .okOr('画像のURLではない')
            .map((cover) => ({ id, cover })),
        )
        .asyncAndThen((known) => setBookCover(env.DB, known.id, known.cover).okOr('本がない'))
        .match({
          ok: (book) => answer(withPage(site)(book)),
          本がない: () => refuse(`${asked.id} の本はありません`),
          画像のURLではない: () =>
            refuse('cover には、prepare_image_uploads が返した image を、そのまま渡してください'),
        }),
  )

  connector.registerTool(
    'import_book',
    {
      title: 'Notionの本を移す',
      description:
        'Notionにある本を1冊、足した日、感想、評価を変えずに、章ごと移す。引っ越しだけに使い、新しい本は add_book で足す。題名が同じ本がもうあれば移さず、added: false と前の本を返す。page は、本人が画面で読むURL。',
      inputSchema: z.object({
        ...WRITTEN,
        addedAt: z.iso
          .datetime({ precision: 3 })
          .describe('Notionの作成日時。例: 2026-12-20T13:05:40.000Z'),
        reading: READING,
        chapters: z.array(CHAPTER).describe('目次の順。「はじめに」や付録も入れる'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (moved) =>
      addBook(env.DB, { id: newBookId(), cover: null, ...moved }).then((result) =>
        answer({ ...result, book: withPage(site)(result.book) }),
      ),
  )

  connector.registerTool(
    'list_books',
    {
      title: '本の一覧を読む',
      description:
        '本を、足したのが新しい順に読む。ガイド、章、感想は入らないので、read_book で読む。hasMore が true なら、続きがある。page は、本人が画面で読むURL。',
      inputSchema: z.object({
        state: z
          .enum([...BOOK_STATES, ALL])
          .default(ALL)
          .describe('本の状態'),
        limit: z.int().min(1).max(100).default(20),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      listBooks(env.DB, asked.state, asked.limit).then((found) =>
        answer({ ...found, books: found.books.map(withPage(site)) }),
      ),
  )

  connector.registerTool(
    'read_book',
    {
      title: '本を1冊読む',
      description:
        '本を1冊、ガイド、章ごとの要約と感想、全体の感想、評価も含めて全部読む。position は、目次の何番目の章か。',
      inputSchema: z.object({ id: BOOK_ID }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      toBookId(asked.id)
        .asyncAndThen((id) => findBook(env.DB, id))
        .map((book) => ({
          ...book,
          // 章に書くときに、どの章かを番号と題名で渡せるようにする
          chapters: book.chapters.map((chapter, index) => ({ position: index + 1, ...chapter })),
        }))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() => refuse(`${asked.id} の本はありません`)),
  )
}
