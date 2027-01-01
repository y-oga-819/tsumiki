import { z } from 'zod'
import type { TextChangeRefusal } from '../domain/change-text'

// 文章の1か所を直すツールに、Claudeが渡すもの
export const TEXT_CHANGE = {
  before: z
    .string()
    .regex(/\S/)
    .describe('今の文章から、直す所を写したもの。1か所に決まる長さにする'),
  after: z
    .string()
    .regex(/\S/)
    .describe(
      '置き換えたあとの文章。消すときは、消す文章の前後も before に入れ、残す文章だけを渡す',
    ),
}

// 直せなかったときに、次に何をすればよいかをClaudeに伝える
// place は直す文章の呼び名、reader は今の文章を読むツール
export const changeRefusals = (
  place: string,
  reader: string,
): Record<TextChangeRefusal, string> => ({
  直す所がない: `before が${place}にありません。${reader} で今の${place}を読み、そのまま写してください`,
  直す所が2つ以上ある: `before が${place}に2か所以上あります。前後の文章も含めて、1か所に決めてください`,
})
