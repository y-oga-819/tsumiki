import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import {
  type Article,
  createArticle,
  createArticleFromX,
  FINDERS,
  GENRES,
  RATINGS,
  type ReadingState,
  STATES,
} from '../domain/article'
import { newArticleId, toArticleId } from '../domain/article-id'
import { dayInJapan } from '../domain/day'
import { answer, refuse } from './answer'
import {
  addArticle,
  addThoughts,
  ALL,
  changeArticleState,
  editGuide,
  findArticle,
  listArticles,
  rateArticle,
} from './articles'
import { AS_WRITTEN, DAY, registerBookTools } from './book-tools'
import { registerChapterTools } from './chapter-tools'
import { registerDigestTools } from './digest-tools'
import { registerImageTools } from './image-tools'
import { registerJournalTools } from './journal-tools'
import { registerTaskTools } from './task-tools'
import { manyPlacesIn, noPlaceIn, TEXT_CHANGE } from './text-change'

// 記事を入れるときに、Claudeが渡す文章
const WRITTEN = {
  url: z.url({ protocol: /^https?$/ }).describe('元の記事のURL'),
  title: z.string().trim().min(1).describe('元の記事の題名。変えない'),
  genre: z.enum(GENRES).nullable().describe('ジャンル。決められなければ null'),
  foundBy: z.enum(FINDERS).describe('見つけた人。本人がURLを送ったものは「自分」'),
  summary: z.string().trim().min(1).describe('1、2行の概要'),
  guide: z.string().trim().min(1).describe('読む前のガイド。Markdownで書く'),
}

// Notionにある記事の状態。感想や評価を持てるのは、読んだ記事だけ
const READING = z.discriminatedUnion('state', [
  z.object({ state: z.literal('あとで読む') }),
  z.object({ state: z.literal('見送り') }),
  z.object({
    state: z.literal('読んだ'),
    thoughts: z.string().regex(/\S/).describe('本人の感想。一字も変えずに渡す'),
    uses: z.string().trim().min(1).describe('使えそうな場面。なければ「特になし」'),
    rating: z.enum(RATINGS).nullable().describe('評価。付いていなければ null'),
    readOn: z.iso.date().nullable().describe('読了日。空なら null'),
    wantsReread: z.boolean().describe('読み返したいか'),
  }),
])

const ID = z.uuid().describe('list_articles や add_article が返した id')

// 記事に、画面で開くURLを付ける。会話で記事の話をするときに、リンクにできる
const withPage =
  (site: string) =>
  <T extends Pick<Article, 'id'>>(article: T): { page: string } & T => ({
    page: `${site}/articles/${article.id}`,
    ...article,
  })

const createConnector = (site: string): McpServer => {
  // registerTool は、渡した connector を書き換える形しかないので、つながずに順に呼ぶ
  const connector = new McpServer({ name: 'tsumiki', version: '0.1.0' })

  connector.registerTool(
    'check_connection',
    {
      title: 'つながりを確かめる',
      description: 'tsumikiにつながるかを確かめる。記事や感想は、読みも書きもしない。',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => ({ content: [{ type: 'text', text: 'tsumikiにつながりました' }] }),
  )

  connector.registerTool(
    'add_article',
    {
      title: '記事を足す',
      description:
        '記事を「あとで読む」に1本足す。URLか題名が同じ記事がもうあれば足さず、added: false と、前の記事(感想と評価も)を返す。題名だけが同じときは、同じ記事かを本人に聞く。page は、本人が画面で読むURL。',
      inputSchema: z.object({
        ...WRITTEN,
        allowSameTitle: z
          .boolean()
          .default(false)
          .describe('題名は同じでも別の記事だと、本人が答えたときだけ true'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      addArticle(
        env.DB,
        createArticle(newArticleId(), new Date(), asked),
        asked.allowSameTitle,
      ).then((result) => answer({ ...result, article: withPage(site)(result.article) })),
  )

  connector.registerTool(
    'import_article',
    {
      title: 'Notionの記事を移す',
      description:
        'Notionにある記事を1本、足した日、状態、感想、評価、読了日を変えずに移す。引っ越しだけに使い、新しい記事は add_article で足す。URLか題名が同じ記事がもうあれば移さず、added: false と前の記事を返す。',
      inputSchema: z.object({
        ...WRITTEN,
        addedAt: z.iso
          .datetime({ precision: 3 })
          .describe('Notionの作成日時。例: 2026-12-20T13:05:40.000Z'),
        reading: READING,
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (moved) =>
      addArticle(env.DB, {
        id: newArticleId(),
        ...moved,
        xPost: null,
        // 読了日が暦にある日付だと、上の z.iso.date() で確かめてある
        reading: moved.reading as ReadingState,
      }).then((result) => answer({ ...result, article: withPage(site)(result.article) })),
  )

  connector.registerTool(
    'import_x_post',
    {
      title: 'Xで紹介した記事を移す',
      description:
        '本人がXで紹介した記事を1本、投稿した日を登録日にして「あとで読む」に移す。引っ越しだけに使う。元の記事を最後まで読み、概要とガイドを書いてから渡す。読めない記事は、推測で書かず、移さない。URLか題名が同じ記事がもうあれば移さず、added: false と前の記事を返す。',
      inputSchema: z.object({
        url: WRITTEN.url,
        title: WRITTEN.title,
        genre: WRITTEN.genre,
        summary: WRITTEN.summary,
        guide: WRITTEN.guide,
        postedOn: DAY.describe('Xに投稿した日(日本の日付)'),
        comment: AS_WRITTEN.nullable().describe(
          '投稿に添えた本人のひとこと。改行も含めて、一字も変えずに渡す。リンクだけの投稿なら null',
        ),
        allowSameTitle: z
          .boolean()
          .default(false)
          .describe('題名は同じでも別の記事だと、確かめたときだけ true'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (moved) =>
      addArticle(
        env.DB,
        createArticleFromX(
          newArticleId(),
          { postedOn: moved.postedOn, comment: moved.comment },
          moved,
        ),
        moved.allowSameTitle,
      ).then((result) => answer({ ...result, article: withPage(site)(result.article) })),
  )

  connector.registerTool(
    'list_articles',
    {
      title: '記事の一覧を読む',
      description:
        '条件に合う記事を、足したのが新しい順に読む。条件は全部に合うものだけを返し、書かなければ絞らない。感想とガイドは入らないので、read_article で読む。xPost は、本人がXで紹介したときの投稿した日とひとこと。紹介していなければ null。hasMore が true なら、続きがある。page は、本人が画面で読むURL。url は、元の記事のURL。',
      inputSchema: z.object({
        state: z.enum([...STATES, ALL]).default(ALL),
        genre: z
          .enum([...GENRES, ALL])
          .default(ALL)
          .describe('ジャンル'),
        foundBy: z
          .enum([...FINDERS, ALL])
          .default(ALL)
          .describe('見つけた人'),
        onlyOnX: z.boolean().default(false).describe('true なら、本人がXで紹介した記事だけ'),
        limit: z.int().min(1).max(100).default(20),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (conditions) =>
      listArticles(env.DB, conditions, conditions.limit).then((found) =>
        answer({ ...found, articles: found.articles.map(withPage(site)) }),
      ),
  )

  connector.registerTool(
    'read_article',
    {
      title: '記事を1本読む',
      description: '記事を1本、ガイド、本人の感想、評価も含めて全部読む。',
      inputSchema: z.object({ id: ID }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (asked) =>
      toArticleId(asked.id)
        .asyncAndThen((id) => findArticle(env.DB, id))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() => refuse(`${asked.id} の記事はありません`)),
  )

  connector.registerTool(
    'add_thoughts',
    {
      title: '感想を書く',
      description:
        '本人の感想を記事に書き、「読んだ」にする。前の感想があれば、消さずに下に足す。書いたあとの記事を返すので、本人の言葉が変わっていないかを確かめる。評価は rate_article で付ける。',
      inputSchema: z.object({
        id: ID,
        thoughts: z
          .string()
          .regex(/\S/)
          .describe('今届いた分の感想。本人の言葉を、一字も変えずに渡す。前に書いた分は含めない'),
        uses: z
          .string()
          .trim()
          .min(1)
          .describe(
            '使えそうな場面。感想からClaudeが書く。前のものと置き換わるので、感想を足すときは、前の分も含めて書き直す。なければ「特になし」',
          ),
        wantsReread: z
          .boolean()
          .default(false)
          .describe(
            'また読みたいと、本人が言ったときだけ true。1度 true にすると、false を渡しても残る',
          ),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (written) =>
      toArticleId(written.id)
        .asyncAndThen((id) => addThoughts(env.DB, id, written, dayInJapan(new Date())))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() => refuse(`${written.id} の記事はありません`)),
  )

  connector.registerTool(
    'rate_article',
    {
      title: '評価を付ける',
      description:
        '読んだ記事に、本人が選んだ評価を付ける。前の評価があれば置き換わる。感想がまだない記事には付けられない。',
      inputSchema: z.object({
        id: ID,
        rating: z.enum(RATINGS).describe('本人が選んだもの。Claudeが推測で決めない'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toArticleId(asked.id)
        .asyncAndThen((id) => rateArticle(env.DB, id, asked.rating))
        .map(withPage(site))
        .map(answer)
        .unwrapOrElse(() => refuse(`${asked.id} の、感想がある記事はありません`)),
  )

  connector.registerTool(
    'change_article_state',
    {
      title: '記事の状態を変える',
      description:
        'まだ読んでいない記事を、「見送り」にするか、「あとで読む」に戻す。本人が、飛ばす、読まない、やっぱり読む、と言ったときに使う。感想がしばらく届かないだけでは、見送りにしない。「読んだ」にするのは add_thoughts。読んだ記事は、感想と評価を残すために、ほかの状態に戻せない。',
      inputSchema: z.object({
        id: ID,
        state: z.enum(STATES).exclude(['読んだ']).describe('変えたあとの状態'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toArticleId(asked.id)
        .asyncAndThen((id) => changeArticleState(env.DB, id, asked.state))
        .map((article) =>
          answer(
            withPage(site)({ id: article.id, title: article.title, state: article.reading.state }),
          ),
        )
        .unwrapOrElse(() => refuse(`${asked.id} の、まだ読んでいない記事はありません`)),
  )

  connector.registerTool(
    'edit_guide',
    {
      title: 'ガイドの一部を直す',
      description:
        '記事の、読む前のガイドの1か所を、before から after に置き換える。ほかの所は一字も変わらず、本人の感想や評価には触らない。先に read_article で今のガイドを読む。書き足すときや図を入れるときは、すぐ上の文章を before に、その文章と足すものをつなげたものを after に入れる。図は、先に prepare_image_uploads で送る。',
      inputSchema: z.object({ id: ID, ...TEXT_CHANGE }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    (asked) =>
      toArticleId(asked.id)
        .okOr('記事がない')
        .asyncAndThen((id) => editGuide(env.DB, id, asked))
        .match({
          // ガイドと感想は長いので返さない
          ok: (edited) => answer(withPage(site)({ id: edited.id, title: edited.title })),
          記事がない: () => refuse('この id の記事はありません'),
          直す所がない: () => refuse(noPlaceIn('ガイド', 'read_article')),
          直す所が2つ以上ある: () => refuse(manyPlacesIn('ガイド')),
        }),
  )

  registerJournalTools(connector, site)
  registerDigestTools(connector, site)
  registerBookTools(connector, site)
  registerChapterTools(connector, site)
  registerImageTools(connector, site)
  registerTaskTools(connector)

  return connector
}

// 呼び出しごとに新しく作る。前の呼び出しのことを覚えておく必要がない
export const answerClaude = (request: Request): Promise<Response> =>
  createMcpHandler(() => createConnector(new URL(request.url).origin)).fetch(request)
